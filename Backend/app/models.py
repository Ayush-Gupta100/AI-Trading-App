import uuid
from datetime import datetime, timezone
from typing import Optional, List
from decimal import Decimal
from sqlalchemy import (
    Column, String, Integer, Float, DateTime, Boolean,
    ForeignKey, Text, JSON, Numeric, Index, UniqueConstraint,
)
from sqlalchemy.orm import relationship, declarative_base
from app.core.database import Base

UTC = timezone.utc


def utc_now() -> datetime:
    return datetime.now(UTC)


class Portfolio(Base):
    __tablename__ = "portfolios"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), default="Paper Trading Portfolio")
    initial_capital = Column(Numeric(15, 2), nullable=False, default=100000.0)
    available_cash = Column(Numeric(15, 2), nullable=False, default=100000.0)
    total_value = Column(Numeric(15, 2), default=100000.0)
    realised_pnl = Column(Numeric(15, 2), default=0.0)
    unrealised_pnl = Column(Numeric(15, 2), default=0.0)
    total_trades = Column(Integer, default=0)
    winning_trades = Column(Integer, default=0)
    losing_trades = Column(Integer, default=0)
    max_daily_loss = Column(Numeric(15, 2), default=0.0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    holdings = relationship("Holding", back_populates="portfolio", cascade="all, delete-orphan")
    trades = relationship("Trade", back_populates="portfolio", cascade="all, delete-orphan")
    snapshots = relationship("PortfolioSnapshot", back_populates="portfolio", cascade="all, delete-orphan")
    signals = relationship("TradingSignal", back_populates="portfolio", cascade="all, delete-orphan")


class Holding(Base):
    __tablename__ = "holdings"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    portfolio_id = Column(String(36), ForeignKey("portfolios.id"), nullable=False, index=True)
    instrument_id = Column(String(36), ForeignKey("instruments.id"), nullable=False, index=True)
    symbol = Column(String(20), nullable=False, index=True)
    quantity = Column(Float, nullable=False, default=0.0)
    average_price = Column(Numeric(15, 4), nullable=False, default=0.0)
    current_price = Column(Numeric(15, 4), default=0.0)
    cost_basis = Column(Numeric(15, 2), default=0.0)
    market_value = Column(Numeric(15, 2), default=0.0)
    unrealised_pnl = Column(Numeric(15, 2), default=0.0)
    realised_pnl = Column(Numeric(15, 2), default=0.0)
    stop_loss_price = Column(Numeric(15, 4), nullable=True)
    take_profit_price = Column(Numeric(15, 4), nullable=True)
    entry_date = Column(DateTime, nullable=True)
    last_updated = Column(DateTime, default=utc_now, onupdate=utc_now)

    portfolio = relationship("Portfolio", back_populates="holdings")
    instrument = relationship("Instrument", back_populates="holdings")

    __table_args__ = (
        UniqueConstraint("portfolio_id", "instrument_id", name="uq_portfolio_instrument"),
    )


class Trade(Base):
    __tablename__ = "trades"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    portfolio_id = Column(String(36), ForeignKey("portfolios.id"), nullable=False, index=True)
    instrument_id = Column(String(36), ForeignKey("instruments.id"), nullable=False, index=True)
    symbol = Column(String(20), nullable=False, index=True)
    side = Column(String(10), nullable=False)  # BUY, SELL
    quantity = Column(Float, nullable=False)
    price = Column(Numeric(15, 4), nullable=False)
    total_value = Column(Numeric(15, 2), nullable=False)
    transaction_charges = Column(Numeric(15, 2), default=0.0)
    net_value = Column(Numeric(15, 2), nullable=False)
    realised_pnl = Column(Numeric(15, 2), default=0.0)
    signal_id = Column(String(36), ForeignKey("trading_signals.id"), nullable=True, index=True)
    strategy_name = Column(String(50), nullable=True)
    execution_time = Column(DateTime, default=utc_now, index=True)
    status = Column(String(20), default="executed")  # executed, rejected, cancelled
    rejection_reason = Column(String(200), nullable=True)

    portfolio = relationship("Portfolio", back_populates="trades")
    instrument = relationship("Instrument", back_populates="trades")
    signal = relationship("TradingSignal", foreign_keys=[signal_id], back_populates="trades")

    __table_args__ = (
        Index("ix_trades_portfolio_time", "portfolio_id", "execution_time"),
    )


class Instrument(Base):
    __tablename__ = "instruments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    symbol = Column(String(20), nullable=False, unique=True, index=True)
    name = Column(String(200), nullable=False)
    category = Column(String(50), nullable=False)  # EQUITY, ETF, INDEX
    sector = Column(String(100), nullable=True)
    exchange = Column(String(20), default="NSE")
    currency = Column(String(10), default="INR")
    is_active = Column(Boolean, default=True)
    is_tradable = Column(Boolean, default=True)
    lot_size = Column(Integer, default=1)
    tick_size = Column(Float, default=0.05)
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)

    holdings = relationship("Holding", back_populates="instrument")
    trades = relationship("Trade", back_populates="instrument")
    market_data = relationship("MarketData", back_populates="instrument", cascade="all, delete-orphan")
    selected_stocks = relationship("SelectedStock", back_populates="instrument", cascade="all, delete-orphan")
    news_articles = relationship("NewsArticle", back_populates="instrument", cascade="all, delete-orphan")


class MarketData(Base):
    __tablename__ = "market_data"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    instrument_id = Column(String(36), ForeignKey("instruments.id"), nullable=False, index=True)
    symbol = Column(String(20), nullable=False, index=True)
    timestamp = Column(DateTime, nullable=False, index=True)
    open = Column(Float, nullable=False)
    high = Column(Float, nullable=False)
    low = Column(Float, nullable=False)
    close = Column(Float, nullable=False)
    volume = Column(BigInteger if False else Integer, nullable=False)
    interval = Column(String(10), default="5m")  # 1m, 5m, 15m, 1h, 1d
    source = Column(String(20), default="yfinance")
    created_at = Column(DateTime, default=utc_now)

    instrument = relationship("Instrument", back_populates="market_data")

    __table_args__ = (
        UniqueConstraint("instrument_id", "timestamp", "interval", name="uq_instrument_timestamp_interval"),
        Index("ix_market_data_symbol_timestamp", "symbol", "timestamp"),
    )


class SelectedStock(Base):
    __tablename__ = "selected_stocks"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    instrument_id = Column(String(36), ForeignKey("instruments.id"), nullable=False, index=True)
    symbol = Column(String(20), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    category = Column(String(50), nullable=False)
    sector = Column(String(100), nullable=True)
    selection_score = Column(Float, nullable=False)
    news_sentiment = Column(Float, default=0.0)
    momentum_score = Column(Float, default=0.0)
    volatility_score = Column(Float, default=0.0)
    selection_reason = Column(Text, nullable=True)
    important_risks = Column(JSON, nullable=True)
    selection_timestamp = Column(DateTime, default=utc_now, index=True)
    run_id = Column(String(36), ForeignKey("stock_selection_runs.id"), nullable=True, index=True)
    is_active = Column(Boolean, default=True)

    instrument = relationship("Instrument", back_populates="selected_stocks")
    run = relationship("StockSelectionRun", back_populates="selected_stocks")


class StockSelectionRun(Base):
    __tablename__ = "stock_selection_runs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    run_type = Column(String(20), nullable=False)  # scheduled, manual
    selection_time = Column(String(10), nullable=False)  # 08:30 or 13:00
    status = Column(String(20), default="running")  # running, completed, failed
    started_at = Column(DateTime, default=utc_now)
    completed_at = Column(DateTime, nullable=True)
    instruments_count = Column(Integer, default=0)
    market_sentiment = Column(String(20), nullable=True)
    summary = Column(Text, nullable=True)
    error_message = Column(Text, nullable=True)

    selected_stocks = relationship("SelectedStock", back_populates="run")


class NewsArticle(Base):
    __tablename__ = "news_articles"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    instrument_id = Column(String(36), ForeignKey("instruments.id"), nullable=True, index=True)
    title = Column(String(500), nullable=False)
    source = Column(String(100), nullable=False)
    publication_timestamp = Column(DateTime, nullable=False, index=True)
    related_instruments = Column(JSON, nullable=True)
    summary = Column(Text, nullable=True)
    importance_score = Column(Float, default=0.0)
    source_url = Column(String(1000), nullable=True)
    sentiment = Column(String(20), nullable=True)  # positive, negative, neutral
    confidence = Column(Float, default=0.0)
    is_confirmed = Column(Boolean, default=False)
    is_speculation = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utc_now)

    instrument = relationship("Instrument", back_populates="news_articles")

    __table_args__ = (
        Index("ix_news_article_pub_time", "publication_timestamp"),
    )


class TradingSignal(Base):
    __tablename__ = "trading_signals"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    portfolio_id = Column(String(36), ForeignKey("portfolios.id"), nullable=False, index=True)
    instrument_id = Column(String(36), ForeignKey("instruments.id"), nullable=False, index=True)
    symbol = Column(String(20), nullable=False, index=True)
    signal_type = Column(String(10), nullable=False)  # BUY, SELL, HOLD
    strategy_name = Column(String(50), nullable=False)
    price = Column(Float, nullable=False)
    confidence = Column(Float, default=0.0)
    stop_loss = Column(Float, nullable=True)
    take_profit = Column(Float, nullable=True)
    quantity_suggested = Column(Float, nullable=True)
    risk_score = Column(Float, default=0.0)
    reasoning = Column(Text, nullable=True)
    is_executed = Column(Boolean, default=False)
    execution_id = Column(String(36), ForeignKey("trades.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=utc_now, index=True)

    portfolio = relationship("Portfolio", back_populates="signals")
    instrument = relationship("Instrument")
    trades = relationship("Trade", foreign_keys="Trade.signal_id", back_populates="signal")
    execution = relationship("Trade", foreign_keys=[execution_id], backref="signal_exec")


class StrategyConfiguration(Base):
    __tablename__ = "strategy_configurations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(50), nullable=False, unique=True)
    description = Column(Text, nullable=True)
    parameters = Column(JSON, nullable=True)
    is_enabled = Column(Boolean, default=True)
    min_score = Column(Float, default=0.0)
    max_positions = Column(Integer, default=5)
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)


class RiskConfiguration(Base):
    __tablename__ = "risk_configurations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), nullable=False, unique=True)
    max_allocation_per_stock = Column(Float, default=0.10)
    max_portfolio_exposure = Column(Float, default=0.80)
    max_positions = Column(Integer, default=5)
    stop_loss_pct = Column(Float, default=0.02)
    take_profit_pct = Column(Float, default=0.04)
    max_daily_loss_pct = Column(Float, default=0.03)
    max_instrument_exposure = Column(Float, default=0.15)
    risk_per_trade_pct = Column(Float, default=0.015)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utc_now)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)


class AlgorithmExecution(Base):
    __tablename__ = "algorithm_executions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    execution_time = Column(DateTime, nullable=False, index=True)
    interval_minutes = Column(Integer, default=5)
    instruments_evaluated = Column(Integer, default=0)
    signals_generated = Column(Integer, default=0)
    trades_executed = Column(Integer, default=0)
    trades_rejected = Column(Integer, default=0)
    status = Column(String(20), default="completed")  # running, completed, failed
    started_at = Column(DateTime, default=utc_now)
    completed_at = Column(DateTime, nullable=True)
    error_message = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)


class BackendLog(Base):
    __tablename__ = "backend_logs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    level = Column(String(10), nullable=False, index=True)
    message = Column(Text, nullable=False)
    component = Column(String(50), nullable=True)
    details = Column(JSON, nullable=True)
    timestamp = Column(DateTime, default=utc_now, index=True)

    __table_args__ = (
        Index("ix_backend_logs_level_timestamp", "level", "timestamp"),
    )


class AgentExecution(Base):
    __tablename__ = "agent_executions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    agent_name = Column(String(50), nullable=False, index=True)
    agent_type = Column(String(50), nullable=False)  # market_research, news_research, etc.
    status = Column(String(20), default="running")  # running, completed, failed
    started_at = Column(DateTime, default=utc_now)
    completed_at = Column(DateTime, nullable=True)
    input_summary = Column(Text, nullable=True)
    output_summary = Column(Text, nullable=True)
    error_message = Column(Text, nullable=True)
    tokens_used = Column(Integer, default=0)
    cost_usd = Column(Float, default=0.0)


class PortfolioSnapshot(Base):
    __tablename__ = "portfolio_snapshots"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    portfolio_id = Column(String(36), ForeignKey("portfolios.id"), nullable=False, index=True)
    snapshot_time = Column(DateTime, nullable=False, index=True)
    total_value = Column(Numeric(15, 2), nullable=False)
    available_cash = Column(Numeric(15, 2), nullable=False)
    realised_pnl = Column(Numeric(15, 2), default=0.0)
    unrealised_pnl = Column(Numeric(15, 2), default=0.0)
    num_positions = Column(Integer, default=0)
    daily_pnl = Column(Numeric(15, 2), default=0.0)

    portfolio = relationship("Portfolio", back_populates="snapshots")