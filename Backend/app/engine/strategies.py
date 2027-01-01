"""Trading strategy engine and execution logic.

Runs deterministic strategies on selected instruments and generates signals.
Supports market-regime routing via Nifty 50 detection.
"""

from typing import List, Optional, Dict, Any
from dataclasses import dataclass
from app.engine.indicators import Strategies, Signal, Indicators
from app.core.risk import RiskManager, RiskCheckResult
from app.core.logging import backend_logger
from app.data.yfinance_client import yfinance_client


# Strategy router: market regime -> enabled strategy names
STRATEGY_ROUTER = {
    "TRENDING": [
        "RSP_MOMENTUM",
        "Momentum EMA Crossover",
    ],
    "SIDEWAYS": [
        "Bollinger RSI Mean Reversion",
    ],
    "HIGH_VOLATILITY": [
        "ATR Breakout",
    ],
    "BEARISH": [],
    "NEUTRAL": [],
}

# Map strategy display names to method names on Strategies class
STRATEGY_METHOD_MAP = {
    "RSP_MOMENTUM": "rsp_momentum_pro",
    "Momentum EMA Crossover": "momentum_ema_crossover",
    "Bollinger RSI Mean Reversion": "bollinger_rsi_mean_reversion",
    "ATR Breakout": "atr_breakout",
    "Trend Following": "trend_following",
}


@dataclass
class StrategyResult:
    symbol: str
    signal_type: str
    strategy_name: str
    price: float
    confidence: float
    stop_loss: Optional[float]
    take_profit: Optional[float]
    quantity_suggested: Optional[float]
    risk_score: float
    reasoning: str

    def to_dict(self) -> Dict[str, Any]:
        """Convert to JSON-serializable dict."""
        return {
            "symbol": str(self.symbol),
            "signal_type": str(self.signal_type),
            "strategy_name": str(self.strategy_name),
            "price": float(self.price) if self.price is not None else None,
            "confidence": float(self.confidence) if self.confidence is not None else 0.0,
            "stop_loss": float(self.stop_loss) if self.stop_loss is not None else None,
            "take_profit": float(self.take_profit) if self.take_profit is not None else None,
            "quantity_suggested": float(self.quantity_suggested) if self.quantity_suggested is not None else None,
            "risk_score": float(self.risk_score) if self.risk_score is not None else 0.0,
            "reasoning": str(self.reasoning) if self.reasoning is not None else "",
        }


class TradingEngine:
    """Runs deterministic strategies on selected instruments and generates signals."""

    def __init__(self, risk_manager: Optional[RiskManager] = None):
        self.strategies = Strategies()
        self.risk_manager = risk_manager or RiskManager()
        self.strategy_map = {
            "Momentum EMA Crossover": self.strategies.momentum_ema_crossover,
            "Bollinger RSI Mean Reversion": self.strategies.bollinger_rsi_mean_reversion,
            "ATR Breakout": self.strategies.atr_breakout,
            "Trend Following": self.strategies.trend_following,
            "RSP_MOMENTUM": self.strategies.rsp_momentum_pro,
        }

    def _detect_market_regime(
        self,
        nifty_df: Optional[Any],
        market_regime: Optional[str],
    ) -> Optional[str]:
        """Resolve the market regime. If not provided, detect from Nifty df."""
        if market_regime is not None:
            return market_regime
        if nifty_df is not None:
            return Indicators.detect_regime(nifty_df)
        return None

    def _get_enabled_strategies(
        self,
        market_regime: Optional[str],
        enabled_strategies: Optional[List[str]],
    ) -> List[str]:
        """Return the list of strategies to evaluate based on regime router."""
        if enabled_strategies is not None:
            return list(enabled_strategies)

        if market_regime is None:
            # No regime info: run all available strategies (backward compatible)
            return list(self.strategy_map.keys())

        return list(STRATEGY_ROUTER.get(market_regime, []))

    def evaluate_instrument(
        self,
        symbol: str,
        df,
        portfolio_value: float,
        available_cash: float,
        current_positions: int,
        existing_position_value: float = 0.0,
        enabled_strategies: Optional[List[str]] = None,
        nifty_df: Optional[Any] = None,
        market_regime: Optional[str] = None,
    ) -> List[StrategyResult]:
        """Evaluate strategies for a single instrument with regime routing."""
        market_regime = self._detect_market_regime(nifty_df, market_regime)
        enabled_strategies = self._get_enabled_strategies(market_regime, enabled_strategies)

        results = []
        current_price = float(df["close"].iloc[-1])

        for strategy_name in enabled_strategies:
            if strategy_name not in self.strategy_map:
                continue

            try:
                method_name = STRATEGY_METHOD_MAP.get(strategy_name, strategy_name.lower().replace(" ", "_"))
                method = getattr(self.strategies, method_name, None)
                if method is None:
                    continue

                # RSP_MOMENTUM needs nifty_df; others take (df, symbol)
                if strategy_name == "RSP_MOMENTUM":
                    signal: Signal = method(df, symbol, nifty_df)
                else:
                    signal: Signal = method(df, symbol)
            except Exception as e:
                backend_logger.error(
                    f"Strategy {strategy_name} error for {symbol}: {str(e)}",
                    component="trading_engine",
                )
                continue

            if signal.signal_type == "HOLD":
                continue

            # Calculate quantity based on risk
            stop_loss_price = signal.stop_loss if signal.stop_loss else current_price * 0.98
            quantity = self.risk_manager.calculate_position_size(
                portfolio_value, current_price, stop_loss_price
            )

            # Risk check
            position_value = quantity * current_price
            risk_check = self.risk_manager.check_position_size(
                portfolio_value, available_cash, position_value,
                current_positions, existing_position_value,
            )

            if not risk_check.approved:
                backend_logger.warning(
                    f"Trade rejected for {symbol}: {risk_check.reason}",
                    component="trading_engine",
                    details={"strategy": strategy_name, "reason": risk_check.reason},
                )
                results.append(StrategyResult(
                    symbol=symbol,
                    signal_type="REJECTED",
                    strategy_name=strategy_name,
                    price=current_price,
                    confidence=signal.confidence,
                    stop_loss=signal.stop_loss,
                    take_profit=signal.take_profit,
                    quantity_suggested=quantity,
                    risk_score=risk_check.risk_score,
                    reasoning=f"Rejected: {risk_check.reason}",
                ))
                continue

            results.append(StrategyResult(
                symbol=symbol,
                signal_type=signal.signal_type,
                strategy_name=strategy_name,
                price=current_price,
                confidence=signal.confidence,
                stop_loss=signal.stop_loss,
                take_profit=signal.take_profit,
                quantity_suggested=quantity,
                risk_score=signal.risk_score,
                reasoning=signal.reasoning,
            ))

        return results

    def evaluate_all(
        self,
        instruments_data: Dict[str, any],
        portfolio_value: float,
        available_cash: float,
        current_positions: int,
        positions_by_symbol: Dict[str, float],
        enabled_strategies: Optional[List[str]] = None,
        nifty_df: Optional[Any] = None,
        market_regime: Optional[str] = None,
    ) -> List[StrategyResult]:
        """Evaluate strategies for all instruments with regime routing."""
        all_results = []
        for symbol, df in instruments_data.items():
            existing_value = positions_by_symbol.get(symbol, 0.0)
            results = self.evaluate_instrument(
                symbol, df, portfolio_value, available_cash,
                current_positions, existing_value, enabled_strategies,
                nifty_df, market_regime,
            )
            all_results.extend(results)
        return all_results
