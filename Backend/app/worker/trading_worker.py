"""Continuous Trading Worker.

Runs the main event loop:
- Stock selection twice daily (08:30 and 13:00 IST)
- Trading algorithm every 5 minutes during market hours (09:15-15:30 IST)
- Graceful shutdown on SIGTERM/SIGINT
- All state persisted in PostgreSQL
"""

import signal
import sys
import time
import threading
from datetime import datetime
from typing import Optional

from app.core.database import SessionLocal, init_db
from app.core.config import settings
from app.core.timezone import (
    now_india, is_market_open, is_market_day, time_to_market_open,
    time_to_market_close, next_five_minute_boundary, format_india_dt,
)
from app.core.calendar import market_calendar
from app.core.logging import backend_logger
from app.workflows.selection_graph import selection_graph
from app.workflows.trading_graph import trading_graph
from app.agents.research_agents import research_crew
from app.models import StockSelectionRun, SelectedStock, AlgorithmExecution, Portfolio
from app.engine.paper_trading import PaperTradingEngine
from app.core.risk import RiskManager


class TradingWorker:
    """Continuous trading worker with graceful shutdown support."""

    def __init__(self):
        self._running = False
        self._shutdown_requested = False
        self._lock = threading.Lock()
        self._last_selection_date: Optional[str] = None
        self._last_selection_times: dict = {}  # "08:30" -> date string
        self._last_trade_time: Optional[datetime] = None
        self._db = None

        # Register signal handlers
        signal.signal(signal.SIGTERM, self._handle_signal)
        signal.signal(signal.SIGINT, self._handle_signal)

    def _handle_signal(self, signum, frame):
        backend_logger.info(
            f"Received signal {signum}, shutting down gracefully",
            component="worker",
        )
        self._shutdown_requested = True

    def _get_db(self):
        if self._db is None:
            self._db = SessionLocal()
        return self._db

    def _close_db(self):
        if self._db is not None:
            self._db.close()
            self._db = None

    def _log(self, level: str, message: str, component: str = "worker", details: dict = None):
        db = self._get_db()
        backend_logger.log(level, message, component, details, db=db)

    def _should_run_selection(self, selection_time_str: str) -> bool:
        """Check if it's time to run stock selection for the given schedule time."""
        now = now_india()
        today_str = now.strftime("%Y-%m-%d")
        now_time = now.strftime("%H:%M")

        # Check if already ran today at this time
        last_run = self._last_selection_times.get(selection_time_str)
        if last_run == today_str:
            return False

        # Check if current time is past the scheduled time
        if now_time >= selection_time_str:
            # Also check we haven't already run very recently (within 10 min)
            if last_run == today_str:
                return False
            return True

        return False

    def _run_stock_selection(self, selection_time_str: str):
        """Run the stock selection workflow."""
        run_id = str(__import__("uuid").uuid4())
        db = self._get_db()

        try:
            self._log("INFO", f"Starting stock selection ({selection_time_str})", "stock_selection")
            backend_logger.info(f"Stock selection started: {selection_time_str}", component="stock_selection")

            # Create selection run record
            run = StockSelectionRun(
                id=run_id,
                run_type="scheduled",
                selection_time=selection_time_str,
                status="running",
                started_at=now_india(),
            )
            db.add(run)
            db.commit()

            # Run CrewAI research
            research_result = research_crew.run_selection(max_stocks=settings.MAX_SELECTED_STOCKS)

            # Run LangGraph selection workflow
            graph_state = {
                "run_id": run_id,
                "selection_time": selection_time_str,
                "messages": [],
                "market_overview": research_result.get("market_research"),
                "candidates": [
                    {"symbol": s, "name": s, "category": "EQUITY", "sector": None, "reason": "CrewAI candidate"}
                    for s in [
                        "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",
                        "HINDUNILVR", "ITC", "BHARTIARTL", "KOTAKBANK", "LT",
                        "AXISBANK", "ASIANPAINT", "MARUTI", "SUNPHARMA", "TITAN",
                    ]
                ],
                "news_articles": research_result.get("news_articles", []),
                "stock_analysis": research_result.get("stock_analyses", []),
                "risk_analysis": research_result.get("risk_evaluations", []),
                "final_ranking": None,
                "status": "running",
                "error": None,
            }

            # Execute graph
            graph_result = selection_graph.invoke(graph_state)

            # Save selected stocks to database
            selected_stocks = graph_result.get("final_ranking", [])
            count = 0
            for stock in selected_stocks:
                # Create or update instrument
                from app.models import Instrument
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
                    id=str(__import__("uuid").uuid4()),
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

            # Update run
            run.status = "completed"
            run.completed_at = now_india()
            run.instruments_count = count
            run.summary = f"Selected {count} instruments for {selection_time_str} session"
            db.commit()

            now = now_india()
            self._last_selection_times[selection_time_str] = now.strftime("%Y-%m-%d")
            self._log("INFO", f"Stock selection completed: {count} instruments", "stock_selection",
                      details={"count": count, "time": selection_time_str})
            backend_logger.info(f"Stock selection completed: {count} instruments", component="stock_selection")

        except Exception as e:
            self._log("ERROR", f"Stock selection failed: {str(e)}", "stock_selection")
            backend_logger.error(f"Stock selection error: {str(e)}", component="stock_selection")
            try:
                run = db.query(StockSelectionRun).filter(StockSelectionRun.id == run_id).first()
                if run:
                    run.status = "failed"
                    run.error_message = str(e)
                    run.completed_at = now_india()
                    db.commit()
            except Exception:
                pass

    def _run_trading_cycle(self):
        """Run one trading cycle (LangGraph trading workflow)."""
        execution_id = str(__import__("uuid").uuid4())
        db = self._get_db()

        try:
            self._log("INFO", "Starting trading cycle", "trading_execution")
            backend_logger.info("Trading cycle started", component="trading_execution")

            exec_record = AlgorithmExecution(
                id=execution_id,
                execution_time=now_india(),
                interval_minutes=settings.TRADING_INTERVAL_MINUTES,
                status="running",
                started_at=now_india(),
            )
            db.add(exec_record)
            db.commit()

            # Run LangGraph trading workflow
            graph_state = {
                "execution_time": now_india().isoformat(),
                "messages": [],
                "selected_instruments": None,
                "market_data": None,
                "validated_data": None,
                "indicators": None,
                "signals": None,
                "risk_results": None,
                "executions": None,
                "portfolio_summary": None,
                "status": "running",
                "error": None,
            }

            graph_result = trading_graph.invoke(graph_state)

            # Update execution record
            exec_record.status = "completed"
            exec_record.completed_at = now_india()
            exec_record.instruments_evaluated = len(graph_result.get("selected_instruments", []))
            exec_record.signals_generated = len(graph_result.get("signals", []))
            exec_record.trades_executed = len([
                e for e in graph_result.get("executions", []) if e.get("success")
            ])
            exec_record.trades_rejected = len([
                e for e in graph_result.get("executions", []) if not e.get("success")
            ])
            exec_record.summary = graph_result.get("portfolio_summary", {}) and str(graph_result["portfolio_summary"])
            db.commit()

            self._log("INFO", "Trading cycle completed", "trading_execution",
                      details={
                         "instruments": exec_record.instruments_evaluated,
                         "signals": exec_record.signals_generated,
                         "executed": exec_record.trades_executed,
                         "rejected": exec_record.trades_rejected,
                      })
            backend_logger.info("Trading cycle completed", component="trading_execution")

        except Exception as e:
            self._log("ERROR", f"Trading cycle failed: {str(e)}", "trading_execution")
            backend_logger.error(f"Trading cycle error: {str(e)}", component="trading_execution")
            try:
                exec_record = db.query(AlgorithmExecution).filter(AlgorithmExecution.id == execution_id).first()
                if exec_record:
                    exec_record.status = "failed"
                    exec_record.error_message = str(e)
                    exec_record.completed_at = now_india()
                    db.commit()
            except Exception:
                pass

    def _wait_until(self, target_dt):
        """Sleep until target datetime, checking shutdown flag periodically."""
        while not self._shutdown_requested:
            now = now_india()
            if now >= target_dt:
                return
            sleep_seconds = min((target_dt - now).total_seconds(), 5.0)
            time.sleep(sleep_seconds)

    def _next_selection_time(self, selection_str: str) -> Optional[datetime]:
        """Compute next datetime for a selection time string."""
        now = now_india()
        h, m = map(int, selection_str.split(":"))
        target = now.replace(hour=h, minute=m, second=0, microsecond=0)
        if target <= now:
            # Try tomorrow
            from datetime import timedelta
            target = target + timedelta(days=1)
        return target

    def run(self):
        """Main worker loop."""
        self._running = True
        backend_logger.info("Trading worker starting", component="worker")
        self._log("INFO", "Trading worker starting", "worker")

        init_db()

        try:
            while not self._shutdown_requested:
                now = now_india()

                # Check if it's a trading day
                if not is_market_day(now):
                    # Sleep until next potential market day
                    self._log("INFO", "Market closed (weekend/holiday), sleeping", "worker")
                    self._wait_until(now_india().replace(hour=8, minute=0, second=0, microsecond=0) + __import__("datetime").timedelta(days=1))
                    continue

                # Check stock selection schedules
                for sel_time in [settings.SELECTION_TIME_1, settings.SELECTION_TIME_2]:
                    if self._should_run_selection(sel_time):
                        self._run_stock_selection(sel_time)

                # Check market hours for trading
                if is_market_open(now):
                    # Determine next 5-minute boundary
                    next_boundary = next_five_minute_boundary(
                        interval_minutes=settings.TRADING_INTERVAL_MINUTES
                    )

                    # Only trade if we're at or past a boundary and haven't traded at this boundary yet
                    if self._last_trade_time is None or next_boundary > self._last_trade_time:
                        if now >= next_boundary:
                            self._run_trading_cycle()
                            self._last_trade_time = next_boundary

                    # Sleep until next boundary or market close
                    close_dt = now_india().replace(
                        hour=int(settings.MARKET_CLOSE_TIME.split(":")[0]),
                        minute=int(settings.MARKET_CLOSE_TIME.split(":")[1]),
                        second=0, microsecond=0,
                    )
                    sleep_target = min(next_boundary + __import__("datetime").timedelta(minutes=settings.TRADING_INTERVAL_MINUTES), close_dt)
                    self._wait_until(sleep_target)
                else:
                    # Market closed - sleep until market open or next check
                    open_info = time_to_market_open(now)
                    if open_info:
                        sleep_seconds = min(open_info.total_seconds(), 300.0)
                    else:
                        sleep_seconds = 300.0
                    time.sleep(sleep_seconds)

        except Exception as e:
            backend_logger.error(f"Worker loop error: {str(e)}", component="worker")
        finally:
            self._running = False
            self._close_db()
            backend_logger.info("Trading worker stopped", component="worker")


def main():
    worker = TradingWorker()
    worker.run()


if __name__ == "__main__":
    main()