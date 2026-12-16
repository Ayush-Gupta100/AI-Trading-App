"""LangGraph Workflow B: Trading Execution Graph.

START -> Load Selected Instruments -> Fetch Market Data -> Validate Data ->
Calculate Indicators -> Generate Strategy Signals -> Risk Management ->
Paper Trade Execution -> Update Portfolio -> Save Logs -> END
"""

from typing import TypedDict, List, Optional, Dict, Any, Annotated
from langgraph.graph import StateGraph, END
from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from app.core.config import settings
from app.core.logging import backend_logger
from app.core.timezone import now_india, is_market_open
from app.data.yfinance_client import yfinance_client
from app.engine.strategies import TradingEngine, StrategyResult
from app.engine.paper_trading import PaperTradingEngine
from app.core.risk import RiskManager


# ---- Typed State ----

class TradingState(TypedDict):
    execution_time: str
    messages: Annotated[List[BaseMessage], ...]
    selected_instruments: Optional[List[Dict[str, Any]]]
    market_data: Optional[Dict[str, Any]]
    validated_data: Optional[Dict[str, Any]]
    indicators: Optional[Dict[str, Any]]
    signals: Optional[List[Dict[str, Any]]]
    risk_results: Optional[List[Dict[str, Any]]]
    executions: Optional[List[Dict[str, Any]]]
    portfolio_summary: Optional[Dict[str, Any]]
    status: str
    error: Optional[str]


# ---- Graph Nodes ----

def load_selected_instruments_node(state: TradingState) -> TradingState:
    """Load selected instruments from database."""
    backend_logger.info("Loading selected instruments", component="trading_graph")
    from app.core.database import SessionLocal
    from app.models import SelectedStock, Instrument

    db = SessionLocal()
    try:
        selected = db.query(SelectedStock).filter(
            SelectedStock.is_active == True
        ).all()

        instruments = []
        for s in selected:
            instruments.append({
                "symbol": s.symbol,
                "name": s.name,
                "category": s.category,
                "sector": s.sector,
                "selection_score": s.selection_score,
            })

        state["selected_instruments"] = instruments
        backend_logger.info(f"Loaded {len(instruments)} selected instruments", component="trading_graph")
    except Exception as e:
        backend_logger.error(f"Load instruments error: {str(e)}", component="trading_graph")
        state["error"] = str(e)
        state["selected_instruments"] = []
    finally:
        db.close()
    return state


def fetch_market_data_node(state: TradingState) -> TradingState:
    """Fetch latest market data for selected instruments."""
    backend_logger.info("Fetching market data", component="trading_graph")
    instruments = state.get("selected_instruments", [])
    market_data = {}

    for inst in instruments:
        symbol = inst["symbol"]
        try:
            df = yfinance_client.get_intraday_data(symbol)
            if df is not None and not df.empty:
                market_data[symbol] = df
            else:
                backend_logger.warning(f"No data for {symbol}", component="trading_graph")
        except Exception as e:
            backend_logger.error(f"Data fetch error for {symbol}: {str(e)}", component="trading_graph")

    state["market_data"] = market_data
    return state


def validate_data_node(state: TradingState) -> TradingState:
    """Validate data timestamps and freshness."""
    backend_logger.info("Validating market data", component="trading_graph")
    from app.core.timezone import now_india

    market_data = state.get("market_data", {})
    now = now_india()
    validated = {}

    for symbol, df in market_data.items():
        if df is None or df.empty:
            continue
        last_ts = df["timestamp"].iloc[-1]
        # Check if data is recent (within last 30 minutes)
        try:
            diff = (now - last_ts).total_seconds() / 60
            if diff <= 30:
                validated[symbol] = df
            else:
                backend_logger.warning(f"Stale data for {symbol}: {diff:.0f} min old", component="trading_graph")
        except Exception:
            validated[symbol] = df

    state["validated_data"] = validated
    return state


def calculate_indicators_node(state: TradingState) -> TradingState:
    """Calculate technical indicators for validated data."""
    backend_logger.info("Calculating indicators", component="trading_graph")
    # Indicators are calculated within strategy evaluation
    # This node just marks that data is ready for indicators
    state["indicators"] = {}
    return state


def generate_signals_node(state: TradingState) -> TradingState:
    """Generate strategy signals for each instrument."""
    backend_logger.info("Generating strategy signals", component="trading_graph")
    validated_data = state.get("validated_data", {})

    engine = TradingEngine()
    signals = []

    for symbol, df in validated_data.items():
        try:
            strategy_results = engine.evaluate_instrument(
                symbol=symbol,
                df=df,
                portfolio_value=100000.0,  # Will be updated with real portfolio
                available_cash=100000.0,
                current_positions=0,
                existing_position_value=0.0,
            )
            for sr in strategy_results:
                signals.append({
                    "symbol": sr.symbol,
                    "signal_type": sr.signal_type,
                    "strategy_name": sr.strategy_name,
                    "price": sr.price,
                    "confidence": sr.confidence,
                    "stop_loss": sr.stop_loss,
                    "take_profit": sr.take_profit,
                    "quantity_suggested": sr.quantity_suggested,
                    "risk_score": sr.risk_score,
                    "reasoning": sr.reasoning,
                })
        except Exception as e:
            backend_logger.error(f"Signal generation error for {symbol}: {str(e)}", component="trading_graph")

    state["signals"] = signals
    backend_logger.info(f"Generated {len(signals)} signals", component="trading_graph")
    return state


def risk_management_node(state: TradingState) -> TradingState:
    """Apply deterministic risk management to signals."""
    backend_logger.info("Applying risk management", component="trading_graph")
    # Risk management is applied within the trading engine evaluate_instrument
    # This node filters out rejected signals
    signals = state.get("signals", [])
    filtered = [s for s in signals if s["signal_type"] != "REJECTED"]
    state["risk_results"] = filtered
    return state


def paper_trade_execution_node(state: TradingState) -> TradingState:
    """Execute paper trades for approved signals."""
    backend_logger.info("Executing paper trades", component="trading_graph")
    from app.core.database import SessionLocal
    from app.models import Portfolio

    signals = state.get("risk_results", [])
    db = SessionLocal()
    try:
        portfolio = db.query(Portfolio).filter(Portfolio.is_active == True).first()
        if not portfolio:
            portfolio = Portfolio(
                initial_capital=settings.INITIAL_CAPITAL,
                available_cash=settings.INITIAL_CAPITAL,
                total_value=settings.INITIAL_CAPITAL,
            )
            db.add(portfolio)
            db.commit()
            db.refresh(portfolio)

        engine = PaperTradingEngine(db)
        executions = []

        # Get current prices and holdings value
        prices = {}
        positions_value = 0.0
        holdings = db.query(__import__("app.models", fromlist=["Holding"]).Holding).filter(
            __import__("app.models", fromlist=["Holding"]).Holding.portfolio_id == portfolio.id,
            __import__("app.models", fromlist=["Holding"]).Holding.quantity > 0,
        ).all()
        current_positions = len(holdings)

        for h in holdings:
            prices[h.symbol] = float(h.current_price or 0.0)
            positions_value += float(h.market_value or 0.0)

        for sig in signals:
            symbol = sig["symbol"]
            signal_type = sig["signal_type"]
            price = sig["price"]
            quantity = sig.get("quantity_suggested") or 0
            strategy_name = sig["strategy_name"]
            stop_loss = sig.get("stop_loss")
            take_profit = sig.get("take_profit")

            if quantity <= 0 or price <= 0:
                continue

            # Update engine with real portfolio state
            engine.risk_manager = RiskManager()
            available_cash = float(portfolio.available_cash)
            portfolio_value = float(portfolio.total_value)

            success, reason = engine.process_signal(
                portfolio, symbol, signal_type, price, quantity,
                strategy_name, stop_loss, take_profit,
            )

            executions.append({
                "symbol": symbol,
                "signal_type": signal_type,
                "success": success,
                "reason": reason,
                "price": price,
                "quantity": quantity,
            })

        # Update valuations
        engine.update_portfolio_valuations(portfolio, prices)
        db.commit()

        state["executions"] = executions
        state["portfolio_summary"] = engine.get_portfolio_summary(portfolio)
        backend_logger.info(f"Executed {len(executions)} trades", component="trading_graph")
    except Exception as e:
        backend_logger.error(f"Trade execution error: {str(e)}", component="trading_graph")
        state["error"] = str(e)
    finally:
        db.close()
    return state


def update_portfolio_node(state: TradingState) -> TradingState:
    """Update portfolio state after execution."""
    # Already done in paper_trade_execution_node
    state["status"] = "portfolio_updated"
    return state


def save_logs_node(state: TradingState) -> TradingState:
    """Save execution logs."""
    backend_logger.info("Saving execution logs", component="trading_graph")
    executions = state.get("executions", [])
    for ex in executions:
        if ex["success"]:
            backend_logger.info(
                f"Trade executed: {ex['symbol']} {ex['signal_type']} @ {ex['price']}",
                component="trading_graph",
                details=ex,
            )
        else:
            backend_logger.warning(
                f"Trade rejected: {ex['symbol']} - {ex['reason']}",
                component="trading_graph",
                details=ex,
            )
    state["status"] = "completed"
    return state


# ---- Build Graph ----

def build_trading_graph():
    workflow = StateGraph(TradingState)

    workflow.add_node("load_selected_instruments", load_selected_instruments_node)
    workflow.add_node("fetch_market_data", fetch_market_data_node)
    workflow.add_node("validate_data", validate_data_node)
    workflow.add_node("calculate_indicators", calculate_indicators_node)
    workflow.add_node("generate_signals", generate_signals_node)
    workflow.add_node("risk_management", risk_management_node)
    workflow.add_node("paper_trade_execution", paper_trade_execution_node)
    workflow.add_node("update_portfolio", update_portfolio_node)
    workflow.add_node("save_logs", save_logs_node)

    workflow.set_entry_point("load_selected_instruments")
    workflow.add_edge("load_selected_instruments", "fetch_market_data")
    workflow.add_edge("fetch_market_data", "validate_data")
    workflow.add_edge("validate_data", "calculate_indicators")
    workflow.add_edge("calculate_indicators", "generate_signals")
    workflow.add_edge("generate_signals", "risk_management")
    workflow.add_edge("risk_management", "paper_trade_execution")
    workflow.add_edge("paper_trade_execution", "update_portfolio")
    workflow.add_edge("update_portfolio", "save_logs")
    workflow.add_edge("save_logs", END)

    return workflow.compile()


trading_graph = build_trading_graph()