"""Paper trading engine - manages portfolio state, positions, and P&L."""

from typing import Optional, Dict, Any, List, Tuple
from sqlalchemy.orm import Session
from app.models import Portfolio, Holding, Trade, Instrument, PortfolioSnapshot
from app.core.risk import RiskManager
from app.core.logging import backend_logger
from app.core.timezone import now_india
from app.engine.execution import PaperTradeExecutor


class PaperTradingEngine:
    """High-level paper trading engine."""

    def __init__(self, db: Session, risk_manager: Optional[RiskManager] = None):
        self.db = db
        self.risk_manager = risk_manager or RiskManager()
        self.executor = PaperTradeExecutor(db, risk_manager)

    def get_or_create_portfolio(self, name: str = "Paper Trading Portfolio") -> Portfolio:
        portfolio = self.db.query(Portfolio).filter(Portfolio.name == name).first()
        if not portfolio:
            portfolio = Portfolio(
                name=name,
                initial_capital=100000.0,
                available_cash=100000.0,
                total_value=100000.0,
            )
            self.db.add(portfolio)
            self.db.commit()
            self.db.refresh(portfolio)
        return portfolio

    def update_portfolio_valuations(self, portfolio: Portfolio, prices: Dict[str, float]):
        """Update all holdings with current prices and recalculate P&L."""
        total_value = portfolio.available_cash
        total_unrealised = 0.0

        holdings = self.db.query(Holding).filter(
            Holding.portfolio_id == portfolio.id,
            Holding.quantity > 0,
        ).all()

        for holding in holdings:
            price = prices.get(holding.symbol, holding.current_price or 0.0)
            holding.current_price = price
            holding.market_value = holding.quantity * price
            holding.unrealised_pnl = (price - holding.average_price) * holding.quantity
            total_value += holding.market_value
            total_unrealised += holding.unrealised_pnl

        portfolio.total_value = total_value
        portfolio.unrealised_pnl = total_unrealised
        self.db.commit()

    def process_signal(
        self,
        portfolio: Portfolio,
        symbol: str,
        signal_type: str,
        price: float,
        quantity: float,
        strategy_name: str,
        stop_loss: Optional[float] = None,
        take_profit: Optional[float] = None,
        signal=None,
    ) -> Tuple[bool, Optional[str]]:
        """Process a trading signal and execute if valid."""
        if signal_type == "BUY":
            success, reason, trade = self.executor.execute_buy(
                portfolio, symbol, quantity, price, signal,
                strategy_name, stop_loss, take_profit,
            )
            return success, reason
        elif signal_type == "SELL":
            success, reason, trade = self.executor.execute_sell(
                portfolio, symbol, quantity, price, signal, strategy_name,
            )
            return success, reason
        return True, None

    def check_exits(
        self,
        portfolio: Portfolio,
        prices: Dict[str, float],
    ) -> List[Tuple[str, str, float]]:
        """Check all holdings for stop loss / take profit triggers."""
        exits = []
        holdings = self.db.query(Holding).filter(
            Holding.portfolio_id == portfolio.id,
            Holding.quantity > 0,
        ).all()

        for holding in holdings:
            current_price = prices.get(holding.symbol, holding.current_price or 0.0)
            trigger = self.executor.check_stop_loss_take_profit(
                portfolio, holding, current_price
            )
            if trigger:
                trigger_type, trigger_price = trigger
                exits.append((holding.symbol, trigger_type, trigger_price))

        return exits

    def get_portfolio_summary(self, portfolio: Portfolio) -> Dict[str, Any]:
        """Get portfolio summary including P&L."""
        return {
            "id": portfolio.id,
            "name": portfolio.name,
            "initial_capital": float(portfolio.initial_capital),
            "available_cash": float(portfolio.available_cash),
            "total_value": float(portfolio.total_value),
            "realised_pnl": float(portfolio.realised_pnl or 0.0),
            "unrealised_pnl": float(portfolio.unrealised_pnl or 0.0),
            "total_return_pct": ((float(portfolio.total_value) - float(portfolio.initial_capital)) / float(portfolio.initial_capital)) * 100,
            "total_trades": portfolio.total_trades,
            "winning_trades": portfolio.winning_trades,
            "losing_trades": portfolio.losing_trades,
        }

    def create_snapshot(self, portfolio: Portfolio):
        """Create a portfolio snapshot for historical tracking."""
        holdings_count = self.db.query(Holding).filter(
            Holding.portfolio_id == portfolio.id,
            Holding.quantity > 0,
        ).count()

        snapshot = PortfolioSnapshot(
            portfolio_id=portfolio.id,
            snapshot_time=now_india(),
            total_value=portfolio.total_value,
            available_cash=portfolio.available_cash,
            realised_pnl=portfolio.realised_pnl or 0.0,
            unrealised_pnl=portfolio.unrealised_pnl or 0.0,
            num_positions=holdings_count,
            daily_pnl=0.0,  # Could be calculated from previous snapshot
        )
        self.db.add(snapshot)
        self.db.commit()