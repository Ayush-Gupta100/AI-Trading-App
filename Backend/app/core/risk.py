from typing import Optional, Dict, Any, Tuple
from decimal import Decimal
from app.core.config import settings
from app.core.logging import backend_logger


class RiskCheckResult:
    def __init__(self, approved: bool, reason: Optional[str] = None, risk_score: float = 0.0):
        self.approved = approved
        self.reason = reason
        self.risk_score = risk_score


class RiskManager:
    """Deterministic risk management. AI/LLM cannot bypass these controls."""

    def __init__(
        self,
        max_allocation_per_stock: Optional[float] = None,
        max_portfolio_exposure: Optional[float] = None,
        max_positions: Optional[int] = None,
        stop_loss_pct: Optional[float] = None,
        take_profit_pct: Optional[float] = None,
        max_daily_loss_pct: Optional[float] = None,
        max_instrument_exposure: Optional[float] = None,
        risk_per_trade_pct: Optional[float] = None,
    ):
        self.max_allocation_per_stock = max_allocation_per_stock if max_allocation_per_stock is not None else settings.MAX_ALLOCATION_PER_STOCK
        self.max_portfolio_exposure = max_portfolio_exposure if max_portfolio_exposure is not None else settings.MAX_PORTFOLIO_EXPOSURE
        self.max_positions = max_positions if max_positions is not None else settings.MAX_POSITIONS
        self.stop_loss_pct = stop_loss_pct if stop_loss_pct is not None else settings.STOP_LOSS_PCT
        self.take_profit_pct = take_profit_pct if take_profit_pct is not None else settings.TAKE_PROFIT_PCT
        self.max_daily_loss_pct = max_daily_loss_pct if max_daily_loss_pct is not None else settings.MAX_DAILY_LOSS_PCT
        self.max_instrument_exposure = max_instrument_exposure if max_instrument_exposure is not None else settings.MAX_INSTRUMENT_EXPOSURE
        self.risk_per_trade_pct = risk_per_trade_pct if risk_per_trade_pct is not None else settings.RISK_PER_TRADE_PCT

    def check_position_size(
        self,
        portfolio_value: float,
        available_cash: float,
        position_price: float,
        current_positions: int,
        existing_position_value: float = 0.0,
    ) -> RiskCheckResult:
        """Validate position sizing against risk limits."""

        # Max positions check
        if current_positions >= self.max_positions and existing_position_value <= 0:
            return RiskCheckResult(
                approved=False,
                reason=f"Maximum positions ({self.max_positions}) reached",
                risk_score=1.0,
            )

        # Max allocation per stock
        max_alloc_value = portfolio_value * self.max_allocation_per_stock
        if position_price > max_alloc_value:
            return RiskCheckResult(
                approved=False,
                reason=f"Position size exceeds max allocation per stock ({self.max_allocation_per_stock:.0%})",
                risk_score=0.9,
            )

        # Max portfolio exposure
        total_exposure = existing_position_value + position_price
        if total_exposure > portfolio_value * self.max_portfolio_exposure:
            return RiskCheckResult(
                approved=False,
                reason=f"Total exposure would exceed max portfolio exposure ({self.max_portfolio_exposure:.0%})",
                risk_score=0.85,
            )

        # Available cash check
        if position_price > available_cash:
            return RiskCheckResult(
                approved=False,
                reason="Insufficient cash for position",
                risk_score=0.95,
            )

        return RiskCheckResult(approved=True, risk_score=0.1)

    def check_stop_loss(
        self,
        entry_price: float,
        current_price: float,
        side: str = "LONG",
    ) -> bool:
        """Check if stop loss is triggered."""
        if side == "LONG":
            return current_price <= entry_price * (1 - self.stop_loss_pct)
        else:
            return current_price >= entry_price * (1 + self.stop_loss_pct)

    def check_take_profit(
        self,
        entry_price: float,
        current_price: float,
        side: str = "LONG",
    ) -> bool:
        """Check if take profit is triggered."""
        if side == "LONG":
            return current_price >= entry_price * (1 + self.take_profit_pct)
        else:
            return current_price <= entry_price * (1 - self.take_profit_pct)

    def check_daily_loss(
        self,
        daily_pnl: float,
        portfolio_value: float,
    ) -> RiskCheckResult:
        """Check if daily loss limit is breached."""
        if daily_pnl < 0 and abs(daily_pnl) > portfolio_value * self.max_daily_loss_pct:
            return RiskCheckResult(
                approved=False,
                reason=f"Daily loss limit ({self.max_daily_loss_pct:.0%}) breached",
                risk_score=1.0,
            )
        return RiskCheckResult(approved=True)

    def calculate_position_size(
        self,
        portfolio_value: float,
        price: float,
        stop_loss_price: float,
    ) -> float:
        """Calculate position size based on risk per trade."""
        risk_amount = portfolio_value * self.risk_per_trade_pct
        risk_per_share = abs(price - stop_loss_price)
        if risk_per_share <= 0:
            return 0.0
        quantity = risk_amount / risk_per_share
        # Cap by max allocation
        max_qty = (portfolio_value * self.max_allocation_per_stock) / price
        return min(quantity, max_qty)

    def check_instrument_exposure(
        self,
        portfolio_value: float,
        current_exposure: float,
        new_position_value: float,
    ) -> RiskCheckResult:
        """Check single instrument exposure limit."""
        total = current_exposure + new_position_value
        limit = portfolio_value * self.max_instrument_exposure
        if total > limit:
            return RiskCheckResult(
                approved=False,
                reason=f"Instrument exposure exceeds limit ({self.max_instrument_exposure:.0%})",
                risk_score=0.8,
            )
        return RiskCheckResult(approved=True)

    def compute_stop_loss_price(self, entry_price: float, side: str = "LONG") -> float:
        if side == "LONG":
            return entry_price * (1 - self.stop_loss_pct)
        return entry_price * (1 + self.stop_loss_pct)

    def compute_take_profit_price(self, entry_price: float, side: str = "LONG") -> float:
        if side == "LONG":
            return entry_price * (1 + self.take_profit_pct)
        return entry_price * (1 - self.take_profit_pct)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "max_allocation_per_stock": self.max_allocation_per_stock,
            "max_portfolio_exposure": self.max_portfolio_exposure,
            "max_positions": self.max_positions,
            "stop_loss_pct": self.stop_loss_pct,
            "take_profit_pct": self.take_profit_pct,
            "max_daily_loss_pct": self.max_daily_loss_pct,
            "max_instrument_exposure": self.max_instrument_exposure,
            "risk_per_trade_pct": self.risk_per_trade_pct,
        }


risk_manager = RiskManager()