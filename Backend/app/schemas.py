from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from decimal import Decimal


# ---- Portfolio Schemas ----
class PortfolioBase(BaseModel):
    name: str = "Paper Trading Portfolio"
    initial_capital: float = 100000.0


class PortfolioCreate(PortfolioBase):
    pass


class PortfolioResponse(PortfolioBase):
    id: str
    available_cash: float
    total_value: float
    realised_pnl: float
    unrealised_pnl: float
    total_trades: int
    winning_trades: int
    losing_trades: int
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---- Holding Schemas ----
class HoldingBase(BaseModel):
    symbol: str
    quantity: float
    average_price: float


class HoldingResponse(HoldingBase):
    id: str
    portfolio_id: str
    instrument_id: str
    current_price: float
    cost_basis: float
    market_value: float
    unrealised_pnl: float
    realised_pnl: float
    stop_loss_price: Optional[float] = None
    take_profit_price: Optional[float] = None
    entry_date: Optional[datetime] = None
    last_updated: datetime

    class Config:
        from_attributes = True


# ---- Trade Schemas ----
class TradeBase(BaseModel):
    symbol: str
    side: str
    quantity: float
    price: float
    strategy_name: Optional[str] = None


class TradeResponse(TradeBase):
    id: str
    portfolio_id: str
    instrument_id: str
    total_value: float
    transaction_charges: float
    net_value: float
    realised_pnl: float
    execution_time: datetime
    status: str
    rejection_reason: Optional[str] = None

    class Config:
        from_attributes = True


# ---- Instrument Schemas ----
class InstrumentBase(BaseModel):
    symbol: str
    name: str
    category: str
    sector: Optional[str] = None
    exchange: str = "NSE"
    currency: str = "INR"
    is_tradable: bool = True


class InstrumentResponse(InstrumentBase):
    id: str
    is_active: bool
    created_at: datetime
    updated_at: datetime
    price: Optional[float] = None
    previous_close: Optional[float] = None
    change: Optional[float] = None
    change_pct: Optional[float] = None
    day_high: Optional[float] = None
    day_low: Optional[float] = None
    volume: Optional[int] = None

    class Config:
        from_attributes = True


# ---- Selected Stock Schemas ----
class SelectedStockBase(BaseModel):
    symbol: str
    name: str
    category: str
    sector: Optional[str] = None
    selection_score: float
    news_sentiment: float = 0.0
    momentum_score: float = 0.0
    volatility_score: float = 0.0
    selection_reason: Optional[str] = None
    important_risks: Optional[List[str]] = None


class SelectedStockResponse(SelectedStockBase):
    id: str
    instrument_id: str
    selection_timestamp: datetime
    run_id: Optional[str] = None
    is_active: bool

    class Config:
        from_attributes = True


# ---- Stock Selection Run Schemas ----
class StockSelectionRunResponse(BaseModel):
    id: str
    run_type: str
    selection_time: str
    status: str
    started_at: datetime
    completed_at: Optional[datetime] = None
    instruments_count: int
    market_sentiment: Optional[str] = None
    summary: Optional[str] = None

    class Config:
        from_attributes = True


# ---- News Article Schemas ----
class NewsArticleBase(BaseModel):
    title: str
    source: str
    publication_timestamp: datetime
    related_instruments: Optional[List[str]] = None
    summary: Optional[str] = None
    importance_score: float = 0.0
    source_url: Optional[str] = None
    sentiment: Optional[str] = None
    confidence: float = 0.0
    is_confirmed: bool = False
    is_speculation: bool = False


class NewsArticleResponse(NewsArticleBase):
    id: str
    instrument_id: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ---- Trading Signal Schemas ----
class TradingSignalBase(BaseModel):
    symbol: str
    signal_type: str
    strategy_name: str
    price: float
    confidence: float = 0.0
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    quantity_suggested: Optional[float] = None
    risk_score: float = 0.0
    reasoning: Optional[str] = None


class TradingSignalResponse(TradingSignalBase):
    id: str
    portfolio_id: str
    instrument_id: str
    is_executed: bool
    execution_id: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ---- Market Data Schemas ----
class MarketDataResponse(BaseModel):
    symbol: str
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    volume: int
    interval: str


# ---- Dashboard Schema ----
class DashboardResponse(BaseModel):
    portfolio: PortfolioResponse
    holdings: List[HoldingResponse]
    recent_trades: List[TradeResponse]
    recent_signals: List[TradingSignalResponse]
    recent_logs: List[dict]
    market_status: dict
    selected_stocks: List[SelectedStockResponse]
    algorithm_status: dict


# ---- Algorithm Status ----
class AlgorithmStatus(BaseModel):
    is_running: bool
    market_open: bool
    next_execution: Optional[str] = None
    last_execution: Optional[str] = None
    interval_minutes: int
    executions_today: int
    signals_today: int
    trades_today: int
    active_strategies: List[dict] = []


# ---- Agent Status ----
class AgentStatus(BaseModel):
    agent_name: str
    agent_type: str
    status: str
    last_execution: Optional[str] = None
    total_executions: int


# ---- Log Entry ----
class LogEntry(BaseModel):
    id: str
    level: str
    message: str
    component: Optional[str] = None
    timestamp: datetime


# ---- Strategy Config ----
class StrategyConfigResponse(BaseModel):
    name: str
    description: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = None
    is_enabled: bool
    min_score: float
    max_positions: int


# ---- Risk Config ----
class RiskConfigResponse(BaseModel):
    max_allocation_per_stock: float
    max_portfolio_exposure: float
    max_positions: int
    stop_loss_pct: float
    take_profit_pct: float
    max_daily_loss_pct: float
    max_instrument_exposure: float
    risk_per_trade_pct: float