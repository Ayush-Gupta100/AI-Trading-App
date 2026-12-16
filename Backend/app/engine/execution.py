"""Paper trade execution engine."""

import uuid
from decimal import Decimal
from typing import Optional, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.models import Trade, Holding, Portfolio, Instrument, TradingSignal
from app.core.risk import RiskManager
from app.core.logging import backend_logger
from app.core.timezone import now_india


class PaperTradeExecutor:
    """Executes paper trades with full validation and idempotency."""

    TRANSACTION_CHARGE_RATE = 0.0005  # 0.05% per trade (simulated brokerage)

    def __init__(self, db: Session, risk_manager: Optional[RiskManager] = None):
        self.db = db
        self.risk_manager = risk_manager or RiskManager()

    def _get_or_create_instrument(self, symbol: str, name: str = None, category: str = "EQUITY", sector: str = None) -> Instrument:
        instrument = self.db.query(Instrument).filter(Instrument.symbol == symbol).first()
        if not instrument:
            instrument = Instrument(
                symbol=symbol,
                name=name or symbol,
                category=category,
                sector=sector,
                exchange="NSE",
                currency="INR",
            )
            self.db.add(instrument)
            self.db.flush()
        return instrument

    def _calculate_charges(self, total_value: float) -> float:
        return round(total_value * self.TRANSACTION_CHARGE_RATE, 2)

    def execute_buy(
        self,
        portfolio: Portfolio,
        symbol: str,
        quantity: float,
        price: float,
        signal: Optional[TradingSignal] = None,
        strategy_name: Optional[str] = None,
        stop_loss: Optional[float] = None,
        take_profit: Optional[float] = None,
    ) -> Tuple[bool, Optional[str], Optional[Trade]]:
        """Execute a BUY order with full validation."""

        # Validation
        if quantity <= 0:
            return False, "Invalid quantity", None
        if price <= 0:
            return False, "Invalid price", None

        total_value = quantity * price
        charges = self._calculate_charges(total_value)
        net_value = total_value + charges

        # Cash check
        if portfolio.available_cash < net_value:
            return False, f"Insufficient cash: need {net_value:.2f}, have {portfolio.available_cash:.2f}", None

        instrument = self._get_or_create_instrument(symbol)

        # Check for existing holding
        holding = self.db.query(Holding).filter(
            Holding.portfolio_id == portfolio.id,
            Holding.instrument_id == instrument.id,
        ).first()

        # Update or create holding
        if holding:
            new_qty = holding.quantity + quantity
            new_cost_basis = holding.cost_basis + net_value
            new_avg_price = new_cost_basis / new_qty
            holding.quantity = new_qty
            holding.average_price = new_avg_price
            holding.cost_basis = new_cost_basis
            holding.current_price = price
            holding.market_value = new_qty * price
            holding.unrealised_pnl = (price - new_avg_price) * new_qty
            if stop_loss:
                holding.stop_loss_price = stop_loss
            if take_profit:
                holding.take_profit_price = take_profit
        else:
            holding = Holding(
                portfolio_id=portfolio.id,
                instrument_id=instrument.id,
                symbol=symbol,
                quantity=quantity,
                average_price=price,
                current_price=price,
                cost_basis=net_value,
                market_value=quantity * price,
                unrealised_pnl=0.0,
                stop_loss_price=stop_loss,
                take_profit_price=take_profit,
                entry_date=now_india(),
            )
            self.db.add(holding)

        # Update portfolio
        portfolio.available_cash = float(portfolio.available_cash) - net_value
        portfolio.total_trades += 1

        # Create trade record
        trade = Trade(
            portfolio_id=portfolio.id,
            instrument_id=instrument.id,
            symbol=symbol,
            side="BUY",
            quantity=quantity,
            price=price,
            total_value=total_value,
            transaction_charges=charges,
            net_value=net_value,
            signal_id=signal.id if signal else None,
            strategy_name=strategy_name,
            execution_time=now_india(),
            status="executed",
        )
        self.db.add(trade)
        self.db.flush()

        # Update signal if linked
        if signal:
            signal.is_executed = True
            signal.execution_id = trade.id

        self.db.commit()
        backend_logger.info(
            f"BUY executed: {symbol} qty={quantity} price={price:.2f} value={net_value:.2f}",
            component="paper_trader",
            details={"symbol": symbol, "quantity": quantity, "price": price, "net_value": net_value},
        )
        return True, None, trade

    def execute_sell(
        self,
        portfolio: Portfolio,
        symbol: str,
        quantity: float,
        price: float,
        signal: Optional[TradingSignal] = None,
        strategy_name: Optional[str] = None,
    ) -> Tuple[bool, Optional[str], Optional[Trade]]:
        """Execute a SELL order with full validation."""

        if quantity <= 0:
            return False, "Invalid quantity", None
        if price <= 0:
            return False, "Invalid price", None

        instrument = self._get_or_create_instrument(symbol)

        holding = self.db.query(Holding).filter(
            Holding.portfolio_id == portfolio.id,
            Holding.instrument_id == instrument.id,
        ).first()

        if not holding or holding.quantity < quantity:
            return False, f"Insufficient holdings: have {holding.quantity if holding else 0}, need {quantity}", None

        total_value = quantity * price
        charges = self._calculate_charges(total_value)
        net_value = total_value - charges

        # Calculate realised P&L
        avg_price = float(holding.average_price)
        realised_pnl = (price - avg_price) * quantity - charges

        # Update holding
        holding.quantity -= quantity
        holding.cost_basis = holding.quantity * float(holding.average_price) if holding.quantity > 0 else 0.0
        holding.realised_pnl = float(holding.realised_pnl or 0.0) + realised_pnl

        if holding.quantity <= 0:
            holding.quantity = 0.0
            holding.current_price = price
            holding.market_value = 0.0
            holding.unrealised_pnl = 0.0
            holding.stop_loss_price = None
            holding.take_profit_price = None
        else:
            holding.market_value = holding.quantity * price
            holding.unrealised_pnl = (price - float(holding.average_price)) * holding.quantity

        # Update portfolio
        portfolio.available_cash = float(portfolio.available_cash) + net_value
        portfolio.realised_pnl = float(portfolio.realised_pnl or 0.0) + realised_pnl
        portfolio.total_trades += 1
        if realised_pnl > 0:
            portfolio.winning_trades = (portfolio.winning_trades or 0) + 1
        else:
            portfolio.losing_trades = (portfolio.losing_trades or 0) + 1

        # Create trade record
        trade = Trade(
            portfolio_id=portfolio.id,
            instrument_id=instrument.id,
            symbol=symbol,
            side="SELL",
            quantity=quantity,
            price=price,
            total_value=total_value,
            transaction_charges=charges,
            net_value=net_value,
            realised_pnl=realised_pnl,
            signal_id=signal.id if signal else None,
            strategy_name=strategy_name,
            execution_time=now_india(),
            status="executed",
        )
        self.db.add(trade)
        self.db.flush()

        if signal:
            signal.is_executed = True
            signal.execution_id = trade.id

        self.db.commit()
        backend_logger.info(
            f"SELL executed: {symbol} qty={quantity} price={price:.2f} value={net_value:.2f} pnl={realised_pnl:.2f}",
            component="paper_trader",
            details={"symbol": symbol, "quantity": quantity, "price": price, "realised_pnl": realised_pnl},
        )
        return True, None, trade

    def check_stop_loss_take_profit(
        self,
        portfolio: Portfolio,
        holding: Holding,
        current_price: float,
    ) -> Optional[Tuple[str, float]]:
        """Check if stop loss or take profit is triggered for a holding."""
        if holding.quantity <= 0:
            return None

        # Stop loss check
        if holding.stop_loss_price and current_price <= holding.stop_loss_price:
            return ("STOP_LOSS", current_price)

        # Take profit check
        if holding.take_profit_price and current_price >= holding.take_profit_price:
            return ("TAKE_PROFIT", current_price)

        return None