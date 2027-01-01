"""FastAPI application with all dashboard and data endpoints."""

from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import List, Optional
from datetime import datetime, timedelta

from app.core.config import settings
from app.core.database import SessionLocal, engine, init_db, get_db
from app.core.logging import backend_logger
from app.core.timezone import now_india, is_market_open, format_india_dt
from app.core.calendar import market_calendar
from app.core.risk import risk_manager
from app import models, schemas

# Create database tables
init_db()

app = FastAPI(
    title="QuantEdge AI Paper Trading Backend",
    description="AI-powered algorithmic paper trading system for Indian markets",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---- Health ----

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "timestamp": format_india_dt(now_india()),
        "timezone": str(settings.MARKET_TIMEZONE),
        "market_open": market_calendar.is_open(),
    }


# ---- Dashboard ----

@app.get("/api/dashboard", response_model=schemas.DashboardResponse)
def dashboard(db: Session = Depends(get_db)):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        portfolio = models.Portfolio(
            initial_capital=settings.INITIAL_CAPITAL,
            available_cash=settings.INITIAL_CAPITAL,
            total_value=settings.INITIAL_CAPITAL,
        )
        db.add(portfolio)
        db.commit()
        db.refresh(portfolio)

    holdings = db.query(models.Holding).filter(
        models.Holding.portfolio_id == portfolio.id,
        models.Holding.quantity > 0,
    ).all()

    recent_trades = db.query(models.Trade).filter(
        models.Trade.portfolio_id == portfolio.id,
    ).order_by(desc(models.Trade.execution_time)).limit(10).all()

    recent_signals = db.query(models.TradingSignal).filter(
        models.TradingSignal.portfolio_id == portfolio.id,
    ).order_by(desc(models.TradingSignal.created_at)).limit(10).all()

    recent_logs = db.query(models.BackendLog).order_by(
        desc(models.BackendLog.timestamp)
    ).limit(10).all()

    selected = db.query(models.SelectedStock).filter(
        models.SelectedStock.is_active == True,
    ).all()

    return schemas.DashboardResponse(
        portfolio=portfolio,
        holdings=holdings,
        recent_trades=recent_trades,
        recent_signals=recent_signals,
        recent_logs=[
            {
                "id": l.id,
                "level": l.level,
                "message": l.message,
                "component": l.component,
                "timestamp": l.timestamp,
            } for l in recent_logs
        ],
        market_status=market_calendar.get_market_status(),
        selected_stocks=selected,
        algorithm_status={
            "is_running": True,
            "market_open": market_calendar.is_open(),
            "interval_minutes": settings.TRADING_INTERVAL_MINUTES,
        },
    )


# ---- Portfolio ----

@app.get("/api/portfolio", response_model=schemas.PortfolioResponse)
def get_portfolio(db: Session = Depends(get_db)):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    return portfolio


@app.get("/api/portfolio/holdings", response_model=List[schemas.HoldingResponse])
def get_holdings(db: Session = Depends(get_db)):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        return []
    return db.query(models.Holding).filter(
        models.Holding.portfolio_id == portfolio.id,
        models.Holding.quantity > 0,
    ).all()


@app.get("/api/portfolio/performance")
def get_portfolio_performance(db: Session = Depends(get_db)):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    snapshots = db.query(models.PortfolioSnapshot).filter(
        models.PortfolioSnapshot.portfolio_id == portfolio.id,
    ).order_by(models.PortfolioSnapshot.snapshot_time).all()

    return {
        "portfolio": portfolio,
        "total_return_pct": (
            (float(portfolio.total_value) - float(portfolio.initial_capital))
            / float(portfolio.initial_capital) * 100
        ),
        "realised_pnl": float(portfolio.realised_pnl or 0.0),
        "unrealised_pnl": float(portfolio.unrealised_pnl or 0.0),
        "snapshots": snapshots,
    }


# ---- Portfolio Summary ----

@app.get("/api/portfolio/summary")
def get_portfolio_summary(db: Session = Depends(get_db)):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    holdings = db.query(models.Holding).filter(
        models.Holding.portfolio_id == portfolio.id,
        models.Holding.quantity > 0,
    ).all()

    trades = db.query(models.Trade).filter(
        models.Trade.portfolio_id == portfolio.id,
    ).all()

    initial_capital = float(portfolio.initial_capital or 0)
    total_value = float(portfolio.total_value or 0)
    available_cash = float(portfolio.available_cash or 0)
    realised_pnl = float(portfolio.realised_pnl or 0)
    unrealised_pnl = float(portfolio.unrealised_pnl or 0)
    total_pnl = realised_pnl + unrealised_pnl
    invested_capital = total_value - available_cash
    total_pnl_pct = (total_pnl / initial_capital * 100) if initial_capital > 0 else 0.0

    executed_trades = [t for t in trades if getattr(t, 'status', 'executed') == 'executed']

    return {
        "initialCapital": initial_capital,
        "currentValue": total_value,
        "cash": available_cash,
        "investedCapital": invested_capital,
        "totalPnl": total_pnl,
        "totalPnlPct": round(total_pnl_pct, 2),
        "dailyPnl": 0.0,
        "dailyPnlPct": 0.0,
        "overallReturnPct": round(total_pnl_pct, 2),
        "openPositions": len(holdings),
        "completedTrades": len(executed_trades),
        "currency": "INR",
    }


# ---- Portfolio Analytics ----

@app.get("/api/portfolio/analytics")
def get_portfolio_analytics(db: Session = Depends(get_db)):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    holdings = db.query(models.Holding).filter(
        models.Holding.portfolio_id == portfolio.id,
        models.Holding.quantity > 0,
    ).all()

    snapshots = db.query(models.PortfolioSnapshot).filter(
        models.PortfolioSnapshot.portfolio_id == portfolio.id,
    ).order_by(models.PortfolioSnapshot.snapshot_time).all()

    total_value = float(portfolio.total_value or 0)

    history = []
    for s in snapshots:
        st = getattr(s, 'snapshot_time', None)
        history.append({
            "date": st.strftime("%Y-%m-%d") if hasattr(st, 'strftime') else str(st),
            "value": float(getattr(s, 'total_value', 0) or 0),
            "dailyPnl": float(getattr(s, 'daily_pnl', 0) or 0),
            "cumulativeReturnPct": float(getattr(s, 'cumulative_return_pct', 0) or 0),
        })

    allocation = []
    for h in holdings:
        invested = float(h.quantity or 0) * float(h.average_price or 0)
        current = float(h.quantity or 0) * float(h.current_price or 0)
        allocation.append({
            "symbol": h.symbol,
            "name": h.symbol,
            "category": "EQUITY",
            "value": current,
            "percentage": round(current / total_value * 100, 2) if total_value > 0 else 0.0,
        })

    instrument_performance = []
    for h in holdings:
        invested = float(h.quantity or 0) * float(h.average_price or 0)
        current = float(h.quantity or 0) * float(h.current_price or 0)
        pnl = current - invested
        pnl_pct = (pnl / invested * 100) if invested > 0 else 0.0
        instrument_performance.append({
            "symbol": h.symbol,
            "name": h.symbol,
            "category": "EQUITY",
            "currentPrice": float(h.current_price or 0),
            "pnl": round(pnl, 2),
            "pnlPct": round(pnl_pct, 2),
        })

    return {
        "history": history,
        "allocation": allocation,
        "instrumentPerformance": instrument_performance,
        "strategyPerformance": [],
        "tradeDistribution": [],
    }


# ---- AI Overview ----

@app.get("/api/ai/overview")
def get_ai_overview(db: Session = Depends(get_db)):
    agent_executions = db.query(models.AgentExecution).order_by(
        desc(models.AgentExecution.started_at)
    ).limit(20).all()

    activities = [
        {
            "id": a.id,
            "agentName": a.agent_name,
            "agentType": a.agent_type,
            "status": a.status,
            "startedAt": a.started_at.isoformat() if a.started_at else None,
            "component": "ai_agent",
        }
        for a in agent_executions
    ]

    return {
        "langGraph": {
            "enabled": False,
            "graphs": ["selection_graph", "trading_graph"],
            "status": "idle",
        },
        "crewTasks": [],
        "activities": activities,
        "analyses": [],
        "strategyEvaluations": [],
        "traces": [],
    }


# ---- Trades ----

@app.get("/api/trades", response_model=List[schemas.TradeResponse])
def get_trades(
    db: Session = Depends(get_db),
    limit: int = Query(50, le=500),
    skip: int = Query(0, ge=0),
):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        return []
    return db.query(models.Trade).filter(
        models.Trade.portfolio_id == portfolio.id,
    ).order_by(desc(models.Trade.execution_time)).offset(skip).limit(limit).all()


@app.get("/api/trades/recent", response_model=List[schemas.TradeResponse])
def get_recent_trades(
    db: Session = Depends(get_db),
    limit: int = Query(10, le=100),
):
    portfolio = db.query(models.Portfolio).filter(models.Portfolio.is_active == True).first()
    if not portfolio:
        return []
    return db.query(models.Trade).filter(
        models.Trade.portfolio_id == portfolio.id,
    ).order_by(desc(models.Trade.execution_time)).limit(limit).all()


# ---- Logs ----

@app.get("/api/logs")
def get_logs(
    db: Session = Depends(get_db),
    limit: int = Query(10, le=100),
    level: Optional[str] = Query(None),
):
    query = db.query(models.BackendLog)
    if level:
        query = query.filter(models.BackendLog.level == level)
    logs = query.order_by(desc(models.BackendLog.timestamp)).limit(limit).all()
    return [
        {
            "id": l.id,
            "level": l.level,
            "message": l.message,
            "component": l.component,
            "details": l.details,
            "timestamp": l.timestamp,
        } for l in logs
    ]


# ---- Algorithm ----

@app.get("/api/algorithm/status", response_model=schemas.AlgorithmStatus)
def get_algorithm_status(db: Session = Depends(get_db)):
    strategies = db.query(models.StrategyConfiguration).filter(
        models.StrategyConfiguration.is_enabled == True,
    ).all()
    active_strategies = [
        {
            "name": s.name,
            "status": "ACTIVE" if s.is_enabled else "DISABLED",
            "description": s.description or "",
        }
        for s in strategies
    ]
    if not active_strategies:
        active_strategies = [
            {"name": "Momentum EMA Crossover", "status": "ACTIVE", "description": "12/26 EMA crossover with volume confirmation"},
            {"name": "Bollinger RSI Mean Reversion", "status": "ACTIVE", "description": "Bollinger Band + RSI exhaustion entries"},
            {"name": "ATR Breakout", "status": "ACTIVE", "description": "Range breakout with ATR-based risk sizing"},
            {"name": "Trend Following", "status": "PAUSED", "description": "EMA trend filter + ADX"},
        ]
    return schemas.AlgorithmStatus(
        is_running=True,
        market_open=market_calendar.is_open(),
        interval_minutes=settings.TRADING_INTERVAL_MINUTES,
        executions_today=0,
        signals_today=0,
        trades_today=0,
        active_strategies=active_strategies,
    )


@app.get("/api/algorithm/executions")
def get_algorithm_executions(db: Session = Depends(get_db), limit: int = Query(20, le=100)):
    executions = db.query(models.AlgorithmExecution).order_by(
        desc(models.AlgorithmExecution.execution_time)
    ).limit(limit).all()
    return executions


@app.get("/api/algorithm/strategies", response_model=List[schemas.StrategyConfigResponse])
def get_strategies(db: Session = Depends(get_db)):
    strategies = db.query(models.StrategyConfiguration).filter(
        models.StrategyConfiguration.is_enabled == True,
    ).all()
    if not strategies:
        # Return default strategies
        return [
            schemas.StrategyConfigResponse(
                name="Momentum EMA Crossover",
                description="12/26 EMA crossover with volume confirmation",
                parameters={"fast": 12, "slow": 26},
                is_enabled=True,
                min_score=0.0,
                max_positions=5,
            ),
            schemas.StrategyConfigResponse(
                name="Bollinger RSI Mean Reversion",
                description="Bollinger Band + RSI exhaustion entries",
                parameters={"period": 20, "std_dev": 2.0},
                is_enabled=True,
                min_score=0.0,
                max_positions=5,
            ),
            schemas.StrategyConfigResponse(
                name="ATR Breakout",
                description="Range breakout with ATR-based risk sizing",
                parameters={"lookback": 20, "atr_multiplier": 2.0},
                is_enabled=True,
                min_score=0.0,
                max_positions=5,
            ),
            schemas.StrategyConfigResponse(
                name="Trend Following",
                description="EMA trend filter + ADX",
                parameters={"ema_fast": 20, "ema_slow": 50, "adx_threshold": 25.0},
                is_enabled=True,
                min_score=0.0,
                max_positions=5,
            ),
        ]
    return strategies


@app.get("/api/algorithm/config")
def get_algorithm_config():
    return {
        "interval_minutes": settings.TRADING_INTERVAL_MINUTES,
        "market_timezone": settings.MARKET_TIMEZONE,
        "market_open": settings.MARKET_OPEN_TIME,
        "market_close": settings.MARKET_CLOSE_TIME,
        "initial_capital": settings.INITIAL_CAPITAL,
    }


# ---- Stock Selection ----

@app.get("/api/selection/current", response_model=List[schemas.SelectedStockResponse])
def get_current_selection(db: Session = Depends(get_db)):
    return db.query(models.SelectedStock).filter(
        models.SelectedStock.is_active == True,
    ).order_by(desc(models.SelectedStock.selection_score)).all()


@app.get("/api/selection/history", response_model=List[schemas.StockSelectionRunResponse])
def get_selection_history(db: Session = Depends(get_db), limit: int = Query(10, le=100)):
    return db.query(models.StockSelectionRun).order_by(
        desc(models.StockSelectionRun.started_at)
    ).limit(limit).all()


@app.get("/api/selection/research")
def get_selection_research(db: Session = Depends(get_db), limit: int = Query(20, le=100)):
    articles = db.query(models.NewsArticle).order_by(
        desc(models.NewsArticle.publication_timestamp)
    ).limit(limit).all()
    return articles


# ---- AI Agents ----

@app.get("/api/agents/status", response_model=List[schemas.AgentStatus])
def get_agents_status(db: Session = Depends(get_db)):
    agents = db.query(models.AgentExecution).all()
    # Group by agent name and get latest
    agent_status = {}
    for a in agents:
        if a.agent_name not in agent_status or a.started_at > agent_status[a.agent_name].started_at:
            agent_status[a.agent_name] = a
    return [
        schemas.AgentStatus(
            agent_name=a.agent_name,
            agent_type=a.agent_type,
            status=a.status,
            last_execution=a.started_at.isoformat() if a.started_at else None,
            total_executions=1,
        ) for a in agent_status.values()
    ]


@app.get("/api/agents/executions")
def get_agent_executions(db: Session = Depends(get_db), limit: int = Query(20, le=100)):
    return db.query(models.AgentExecution).order_by(
        desc(models.AgentExecution.started_at)
    ).limit(limit).all()


# ---- Market ----

@app.get("/api/market/watchlist")
def get_market_watchlist(db: Session = Depends(get_db)):
    import math
    from app.data.yfinance_client import yfinance_client, to_yfinance_symbol
    from app.core.timezone import to_india

    def safe_round(val, ndigits=2):
        if val is None:
            return None
        f = float(val)
        return round(f, ndigits) if math.isfinite(f) else None

    # 1. Stocks bought in portfolio (holdings with quantity > 0)
    holdings = (
        db.query(models.Holding)
        .filter(models.Holding.quantity > 0)
        .all()
    )
    holding_map = {h.symbol: h for h in holdings}

    # 2. Stocks chosen by AI/LLM for trading (active selected stocks)
    selected = (
        db.query(models.SelectedStock)
        .filter(models.SelectedStock.is_active == True)
        .order_by(desc(models.SelectedStock.selection_timestamp))
        .all()
    )
    selected_map = {s.symbol: s for s in selected}

    # 3. Merge symbols: holdings first, then selected picks
    merged_symbols = []
    merged_meta = {}
    for h in holdings:
        merged_symbols.append(h.symbol)
        merged_meta[h.symbol] = {
            "symbol": h.symbol,
            "name": h.symbol,
            "category": "EQUITY",
            "exchange": "NSE",
            "source": "portfolio",
            "quantity_held": float(h.quantity),
            "avg_price": float(h.average_price) if h.average_price else 0.0,
            "selection_score": None,
            "selection_reason": None,
        }
    for s in selected:
        if s.symbol not in merged_meta:
            merged_symbols.append(s.symbol)
            merged_meta[s.symbol] = {
                "symbol": s.symbol,
                "name": s.name,
                "category": s.category,
                "exchange": "NSE",
                "source": "selected",
                "quantity_held": 0.0,
                "avg_price": 0.0,
                "selection_score": float(s.selection_score) if s.selection_score is not None else None,
                "selection_reason": s.selection_reason,
            }

    prices = yfinance_client.get_multiple_prices(merged_symbols) if merged_symbols else {}

    result = []
    for symbol in merged_symbols:
        price = prices.get(symbol)
        meta = merged_meta[symbol]

        # Try to fetch 2-day history for change/changePct/dayHigh/dayLow/volume
        change = None
        change_pct = None
        day_high = None
        day_low = None
        volume = None
        previous_close = None

        try:
            hist = yfinance_client.get_historical_data(symbol, period="2d", interval="1d")
            if hist is not None and not hist.empty:
                latest = hist.iloc[-1]
                if price is None:
                    price = float(latest["close"])
                if len(hist) >= 2:
                    prev = hist.iloc[-2]
                    previous_close = float(prev["close"])
                    if previous_close != 0:
                        change = float(latest["close"]) - previous_close
                        change_pct = (change / previous_close * 100)
                day_high = float(latest["high"])
                day_low = float(latest["low"])
                vol = latest["volume"]
                volume = int(vol) if vol is not None and math.isfinite(float(vol)) else None
        except Exception:
            pass

        result.append({
            "symbol": symbol,
            "name": meta["name"],
            "category": meta["category"],
            "exchange": meta["exchange"],
            "price": safe_round(price),
            "previousClose": safe_round(previous_close),
            "change": safe_round(change),
            "changePct": safe_round(change_pct),
            "dayHigh": safe_round(day_high),
            "dayLow": safe_round(day_low),
            "volume": volume,
            "source": meta["source"],
            "quantity_held": meta["quantity_held"],
            "avg_price": meta["avg_price"],
            "selection_score": meta["selection_score"],
            "selection_reason": meta["selection_reason"],
        })

    return result


@app.get("/api/agent/run")
def run_agent_cycle(db: Session = Depends(get_db)):
    """CRON-triggered agent cycle with PostgreSQL advisory lock.
    Safe to hit every 30s; concurrent hits return 'busy' until the
    previous cycle finishes.
    """
    from app.workflows.trading_graph import trading_graph

    now = now_india()
    if not is_market_open(now):
        return {"status": "market_closed", "time": now.isoformat()}

    lock_key = 987654321
    conn = db.connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT pg_try_advisory_lock(%s)", (lock_key,))
            acquired = cur.fetchone()[0]
        if not acquired:
            return {"status": "busy", "message": "Another agent cycle is already running"}

        try:
            result = trading_graph.invoke({})
            return {"status": "completed", "result": result}
        finally:
            with conn.cursor() as cur:
                cur.execute("SELECT pg_advisory_unlock(%s)", (lock_key,))
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.get("/api/selection/run")
def run_selection_cycle(db: Session = Depends(get_db)):
    """On-demand stock selection: CrewAI research + LangGraph ranking.
    Safe to hit manually; uses its own advisory lock so concurrent hits
    don't double-select or corrupt the DB.
    """
    import uuid
    from app.agents.research_agents import research_crew
    from app.workflows.selection_graph import selection_graph
    from app.models import StockSelectionRun, SelectedStock, Instrument
    from app.core.timezone import now_india

    lock_key = 123456789
    conn = db.connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT pg_try_advisory_lock(%s)", (lock_key,))
            acquired = cur.fetchone()[0]
        if not acquired:
            return {"status": "busy", "message": "Another selection cycle is already running"}

        try:
            run_id = str(uuid.uuid4())
            now = now_india()

            run = StockSelectionRun(
                id=run_id,
                run_type="manual",
                selection_time=now.strftime("%H:%M"),
                status="running",
                started_at=now,
            )
            db.add(run)
            db.commit()

            research_result = research_crew.run_selection(max_stocks=settings.MAX_SELECTED_STOCKS)

            candidates = [
                {"symbol": s, "name": s, "category": "EQUITY", "sector": None, "reason": "CrewAI candidate"}
                for s in [
                    "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",
                    "HINDUNILVR", "ITC", "BHARTIARTL", "KOTAKBANK", "LT",
                    "AXISBANK", "ASIANPAINT", "MARUTI", "SUNPHARMA", "TITAN",
                ]
            ]

            graph_state = {
                "run_id": run_id,
                "selection_time": now.strftime("%H:%M"),
                "messages": [],
                "market_overview": research_result.get("market_research"),
                "candidates": candidates,
                "news_articles": research_result.get("news_articles", []),
                "stock_analysis": research_result.get("stock_analyses", []),
                "risk_analysis": research_result.get("risk_evaluations", []),
                "final_ranking": None,
                "status": "running",
                "error": None,
            }

            graph_result = selection_graph.invoke(graph_state)
            selected_stocks = graph_result.get("final_ranking", [])
            count = 0

            for stock in selected_stocks:
                instrument = db.query(Instrument).filter(Instrument.symbol == stock["symbol"]).first()
                if not instrument:
                    instrument = Instrument(
                        symbol=stock["symbol"],
                        name=stock.get("name", stock["symbol"]),
                        category=stock.get("category", "EQUITY"),
                        sector=stock.get("sector"),
                        exchange="NSE",
                        currency="INR",
                    )
                    db.add(instrument)
                    db.flush()

                selected = SelectedStock(
                    id=str(uuid.uuid4()),
                    instrument_id=instrument.id,
                    symbol=stock["symbol"],
                    name=stock.get("name", stock["symbol"]),
                    category=stock.get("category", "EQUITY"),
                    sector=stock.get("sector"),
                    selection_score=stock["selection_score"],
                    news_sentiment=stock.get("news_sentiment", 0.0),
                    momentum_score=stock.get("momentum_score", 0.0),
                    volatility_score=stock.get("volatility_score", 0.0),
                    selection_reason=stock.get("selection_reason", ""),
                    important_risks=stock.get("important_risks", []),
                    selection_timestamp=now_india(),
                    run_id=run_id,
                    is_active=True,
                )
                db.add(selected)
                count += 1

            run.status = "completed"
            run.completed_at = now_india()
            run.instruments_count = count
            run.summary = f"Selected {count} instruments for manual session"
            db.commit()

            return {
                "status": "completed",
                "run_id": run_id,
                "selected_count": count,
                "selected_stocks": selected_stocks,
            }
        finally:
            with conn.cursor() as cur:
                cur.execute("SELECT pg_advisory_unlock(%s)", (lock_key,))
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.get("/api/market/prices")
def get_market_prices(symbols: Optional[str] = Query(None)):
    """Get latest prices for given symbols (comma-separated)."""
    from app.data.yfinance_client import yfinance_client, from_yfinance_symbol
    if not symbols:
        return {}
    sym_list = [s.strip() for s in symbols.split(",")]
    prices = yfinance_client.get_multiple_prices(sym_list)
    return {from_yfinance_symbol(k): v for k, v in prices.items() if v is not None}


@app.get("/api/market/history")
def get_market_history(
    symbol: str,
    period: str = Query("5d"),
    interval: str = Query("5m"),
    db: Session = Depends(get_db),
):
    from app.data.yfinance_client import yfinance_client
    df = yfinance_client.get_historical_data(symbol, period, interval)
    if df is None:
        return []
    records = []
    for _, row in df.iterrows():
        records.append({
            "symbol": symbol,
            "timestamp": row["timestamp"].isoformat() if hasattr(row["timestamp"], "isoformat") else str(row["timestamp"]),
            "open": float(row["open"]),
            "high": float(row["high"]),
            "low": float(row["low"]),
            "close": float(row["close"]),
            "volume": int(row["volume"]),
            "interval": interval,
        })
    return records


@app.on_event("startup")
def startup():
    backend_logger.info("Backend starting up", component="api")
    market_calendar.get_market_status()


@app.on_event("shutdown")
def shutdown():
    backend_logger.info("Backend shutting down", component="api")