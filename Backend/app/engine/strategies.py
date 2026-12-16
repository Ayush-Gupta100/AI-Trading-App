"""Trading strategy engine and execution logic."""

from typing import List, Optional, Dict, Any
from dataclasses import dataclass
from app.engine.indicators import Strategies, Signal
from app.core.risk import RiskManager, RiskCheckResult
from app.core.logging import backend_logger
from app.data.yfinance_client import yfinance_client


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
        }

    def evaluate_instrument(
        self,
        symbol: str,
        df,
        portfolio_value: float,
        available_cash: float,
        current_positions: int,
        existing_position_value: float = 0.0,
        enabled_strategies: Optional[List[str]] = None,
    ) -> List[StrategyResult]:
        """Evaluate all enabled strategies for a single instrument."""
        if enabled_strategies is None:
            enabled_strategies = list(self.strategy_map.keys())

        results = []
        current_price = float(df["close"].iloc[-1])

        for strategy_name in enabled_strategies:
            if strategy_name not in self.strategy_map:
                continue

            try:
                signal: Signal = self.strategy_map[strategy_name](df, symbol)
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
    ) -> List[StrategyResult]:
        """Evaluate strategies for all instruments."""
        all_results = []
        for symbol, df in instruments_data.items():
            existing_value = positions_by_symbol.get(symbol, 0.0)
            results = self.evaluate_instrument(
                symbol, df, portfolio_value, available_cash,
                current_positions, existing_value, enabled_strategies,
            )
            all_results.extend(results)
        return all_results