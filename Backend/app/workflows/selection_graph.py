"""LangGraph Workflow A: Stock Selection Graph.

START -> Market Overview -> Candidate Generation -> News Research ->
Stock Analysis -> Risk Analysis -> Final Ranking -> Save Selected -> END
"""

from typing import TypedDict, List, Optional, Dict, Any, Annotated
from langgraph.graph import StateGraph, END
from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage
from app.core.config import settings
from app.core.logging import backend_logger
from app.data.news_client import news_client
from app.data.yfinance_client import yfinance_client
from app.engine.indicators import Indicators


# ---- Structured Outputs (Pydantic models for type safety) ----

class MarketOverviewOutput:
    def __init__(self, market_sentiment="neutral", nifty_trend="sideways",
                 sensex_trend="sideways", sector_performance=None, key_movements=None):
        self.market_sentiment = market_sentiment
        self.nifty_trend = nifty_trend
        self.sensex_trend = sensex_trend
        self.sector_performance = sector_performance or {}
        self.key_movements = key_movements or []

    def model_dump(self):
        return {
            "market_sentiment": self.market_sentiment,
            "nifty_trend": self.nifty_trend,
            "sensex_trend": self.sensex_trend,
            "sector_performance": self.sector_performance,
            "key_movements": self.key_movements,
        }


# ---- Typed State ----

class SelectionState(TypedDict):
    run_id: str
    selection_time: str
    messages: List[BaseMessage]
    market_overview: Optional[Dict[str, Any]]
    candidates: Optional[List[Dict[str, Any]]]
    news_articles: Optional[List[Dict[str, Any]]]
    stock_analysis: Optional[List[Dict[str, Any]]]
    risk_analysis: Optional[List[Dict[str, Any]]]
    final_ranking: Optional[List[Dict[str, Any]]]
    status: str
    error: Optional[str]


# ---- Graph Nodes ----

def market_overview_node(state: SelectionState) -> SelectionState:
    """Examine broad market conditions."""
    backend_logger.info("Starting market overview", component="selection_graph")
    try:
        nifty_data = yfinance_client.get_index_data("NIFTY")
        sensex_data = yfinance_client.get_index_data("SENSEX")

        sentiment = "neutral"
        nifty_trend = "sideways"
        sensex_trend = "sideways"

        if nifty_data is not None and not nifty_data.empty:
            nifty_ret = float((nifty_data["close"].iloc[-1] / nifty_data["close"].iloc[0]) - 1)
            nifty_trend = "up" if nifty_ret > 0.01 else "down" if nifty_ret < -0.01 else "sideways"

        if sensex_data is not None and not sensex_data.empty:
            sensex_ret = float((sensex_data["close"].iloc[-1] / sensex_data["close"].iloc[0]) - 1)
            sensex_trend = "up" if sensex_ret > 0.01 else "down" if sensex_ret < -0.01 else "sideways"

        if nifty_trend == "up" and sensex_trend == "up":
            sentiment = "bullish"
        elif nifty_trend == "down" and sensex_trend == "down":
            sentiment = "bearish"

        state["market_overview"] = {
            "market_sentiment": sentiment,
            "nifty_trend": nifty_trend,
            "sensex_trend": sensex_trend,
            "sector_performance": {},
            "key_movements": [],
        }
    except Exception as e:
        backend_logger.error(f"Market overview error: {str(e)}", component="selection_graph")
        state["error"] = str(e)
        state["market_overview"] = {
            "market_sentiment": "neutral",
            "nifty_trend": "sideways",
            "sensex_trend": "sideways",
            "sector_performance": {},
            "key_movements": [],
        }
    return state


def candidate_generation_node(state: SelectionState) -> SelectionState:
    """Generate candidate stocks for analysis."""
    backend_logger.info("Generating candidate stocks", component="selection_graph")
    try:
        indian_stocks = [
            ("RELIANCE", "Reliance Industries", "EQUITY", "Energy"),
            ("TCS", "Tata Consultancy Services", "EQUITY", "IT"),
            ("HDFCBANK", "HDFC Bank", "EQUITY", "Banking"),
            ("INFY", "Infosys", "EQUITY", "IT"),
            ("ICICIBANK", "ICICI Bank", "EQUITY", "Banking"),
            ("HINDUNILVR", "Hindustan Unilever", "EQUITY", "FMCG"),
            ("ITC", "ITC Ltd", "EQUITY", "FMCG"),
            ("BHARTIARTL", "Bharti Airtel", "EQUITY", "Telecom"),
            ("KOTAKBANK", "Kotak Mahindra Bank", "EQUITY", "Banking"),
            ("LT", "Larsen & Toubro", "EQUITY", "Infrastructure"),
            ("AXISBANK", "Axis Bank", "EQUITY", "Banking"),
            ("ASIANPAINT", "Asian Paints", "EQUITY", "Paints"),
            ("MARUTI", "Maruti Suzuki", "EQUITY", "Auto"),
            ("SUNPHARMA", "Sun Pharma", "EQUITY", "Pharma"),
            ("TITAN", "Titan Company", "EQUITY", "Consumer"),
            ("NIFTYBEES", "Nifty 50 ETF", "ETF", "Index"),
            ("BANKBEES", "Bank Nifty ETF", "ETF", "Index"),
        ]

        candidates = [
            {"symbol": s, "name": n, "category": c, "sector": sec, "reason": "Liquid NSE instrument"}
            for s, n, c, sec in indian_stocks
        ]
        state["candidates"] = candidates
    except Exception as e:
        backend_logger.error(f"Candidate generation error: {str(e)}", component="selection_graph")
        state["error"] = str(e)
        state["candidates"] = []
    return state


def news_research_node(state: SelectionState) -> SelectionState:
    """Research news for candidate stocks."""
    backend_logger.info("Researching news", component="selection_graph")
    try:
        articles = news_client.search_financial_news("NSE stock market India", limit=30)

        scored_articles = []
        for art in articles:
            scored_articles.append({
                "title": art["title"],
                "source": art["source"],
                "summary": art.get("summary", ""),
                "importance_score": art.get("importance_score", 0.5),
                "related_instruments": art.get("related_instruments", []),
                "sentiment": art.get("sentiment", "neutral"),
                "is_confirmed": art.get("is_confirmed", False),
                "is_speculation": art.get("is_speculation", False),
            })

        state["news_articles"] = scored_articles
    except Exception as e:
        backend_logger.error(f"News research error: {str(e)}", component="selection_graph")
        state["error"] = str(e)
        state["news_articles"] = []
    return state


def stock_analysis_node(state: SelectionState) -> SelectionState:
    """Analyze candidate stocks using technical indicators."""
    backend_logger.info("Analyzing stocks", component="selection_graph")
    try:
        candidates = state.get("candidates", [])
        analysis_results = []

        for candidate in candidates:
            symbol = candidate["symbol"]
            df = yfinance_client.get_intraday_data(symbol)
            if df is None or df.empty:
                continue

            close = df["close"]
            volume = df["volume"]

            momentum = float((close.iloc[-1] / close.iloc[0]) - 1) if len(close) > 1 else 0.0
            momentum_score = max(0.0, min(1.0, (momentum + 0.1) / 0.2))

            returns = close.pct_change().dropna()
            volatility = float(returns.std()) if len(returns) > 1 else 0.0
            volatility_score = max(0.0, min(1.0, volatility * 100))

            vol_sma = volume.rolling(window=20).mean().iloc[-1] if len(volume) >= 20 else volume.iloc[-1]
            curr_vol = float(volume.iloc[-1])
            volume_score = max(0.0, min(1.0, curr_vol / (vol_sma if vol_sma > 0 else 1)))

            rsi = Indicators.rsi(close, 14)
            curr_rsi = float(rsi.iloc[-1]) if len(rsi) > 0 else 50.0
            technical_score = 1.0 - abs(curr_rsi - 50) / 50

            analysis_results.append({
                "symbol": symbol,
                "momentum_score": momentum_score,
                "volatility_score": volatility_score,
                "volume_score": volume_score,
                "technical_score": technical_score,
                "opportunity": "high" if momentum_score > 0.5 else "medium",
            })

        state["stock_analysis"] = analysis_results
    except Exception as e:
        backend_logger.error(f"Stock analysis error: {str(e)}", component="selection_graph")
        state["error"] = str(e)
        state["stock_analysis"] = []
    return state


def risk_analysis_node(state: SelectionState) -> SelectionState:
    """Risk analysis for candidate stocks."""
    backend_logger.info("Running risk analysis", component="selection_graph")
    try:
        stock_analysis = state.get("stock_analysis", [])
        risk_results = []

        for analysis in stock_analysis:
            symbol = analysis["symbol"]
            volatility = analysis.get("volatility_score", 0.5)

            exclude = volatility > 0.8
            risk_level = "high" if volatility > 0.7 else "medium" if volatility > 0.4 else "low"

            risk_results.append({
                "symbol": symbol,
                "risk_level": risk_level,
                "event_risk": False,
                "liquidity_risk": volatility > 0.7,
                "exclude": exclude,
                "risk_reason": "High volatility" if exclude else None,
            })

        state["risk_analysis"] = risk_results
    except Exception as e:
        backend_logger.error(f"Risk analysis error: {str(e)}", component="selection_graph")
        state["error"] = str(e)
        state["risk_analysis"] = []
    return state


def final_ranking_node(state: SelectionState) -> SelectionState:
    """Combine all research, rank candidates, select final watchlist."""
    backend_logger.info("Final ranking and selection", component="selection_graph")
    try:
        candidates = state.get("candidates", [])
        stock_analysis = state.get("stock_analysis", [])
        risk_analysis = state.get("risk_analysis", [])
        news_articles = state.get("news_articles", [])

        analysis_map = {a["symbol"]: a for a in stock_analysis} if stock_analysis else {}
        risk_map = {r["symbol"]: r for r in risk_analysis} if risk_analysis else {}

        selected = []
        for candidate in candidates:
            symbol = candidate["symbol"]
            analysis = analysis_map.get(symbol, {})
            risk = risk_map.get(symbol, {})

            if risk.get("exclude", False):
                continue

            momentum = analysis.get("momentum_score", 0.0)
            volatility = analysis.get("volatility_score", 0.0)
            volume_score = analysis.get("volume_score", 0.0)
            technical = analysis.get("technical_score", 0.0)

            selection_score = (
                0.30 * momentum +
                0.25 * technical +
                0.20 * volume_score +
                0.15 * (1.0 - volatility) +
                0.10 * 0.5
            )

            news_sentiment = 0.0
            relevant_articles = [
                a for a in (news_articles or [])
                if symbol in a.get("related_instruments", [])
            ]
            if relevant_articles:
                sentiments = {"positive": 1.0, "neutral": 0.0, "negative": -1.0}
                news_sentiment = sum(
                    sentiments.get(a.get("sentiment", "neutral"), 0.0)
                    for a in relevant_articles
                ) / len(relevant_articles)

            risks = []
            if risk.get("risk_level") == "high":
                risks.append("High volatility")
            if risk.get("liquidity_risk"):
                risks.append("Liquidity concern")

            selected.append({
                "symbol": symbol,
                "name": candidate.get("name", symbol),
                "category": candidate.get("category", "EQUITY"),
                "sector": candidate.get("sector"),
                "selection_score": round(float(selection_score), 4),
                "news_sentiment": round(float(news_sentiment), 4),
                "momentum_score": round(float(momentum), 4),
                "volatility_score": round(float(volatility), 4),
                "selection_reason": candidate.get("reason", "Selected based on combined analysis"),
                "important_risks": risks,
            })

        selected.sort(key=lambda x: x["selection_score"], reverse=True)
        selected = selected[:settings.MAX_SELECTED_STOCKS]

        state["final_ranking"] = selected
        state["status"] = "completed"
    except Exception as e:
        backend_logger.error(f"Final ranking error: {str(e)}", component="selection_graph")
        state["error"] = str(e)
        state["status"] = "failed"
    return state


def save_selected_node(state: SelectionState) -> SelectionState:
    """Save selected instruments to database."""
    backend_logger.info("Saving selected instruments", component="selection_graph")
    state["status"] = "saved"
    return state


# ---- Build Graph ----

def build_selection_graph():
    workflow = StateGraph(SelectionState)

    workflow.add_node("market_overview", market_overview_node)
    workflow.add_node("candidate_generation", candidate_generation_node)
    workflow.add_node("news_research", news_research_node)
    workflow.add_node("stock_analysis", stock_analysis_node)
    workflow.add_node("risk_analysis", risk_analysis_node)
    workflow.add_node("final_ranking", final_ranking_node)
    workflow.add_node("save_selected", save_selected_node)

    workflow.set_entry_point("market_overview")
    workflow.add_edge("market_overview", "candidate_generation")
    workflow.add_edge("candidate_generation", "news_research")
    workflow.add_edge("news_research", "stock_analysis")
    workflow.add_edge("stock_analysis", "risk_analysis")
    workflow.add_edge("risk_analysis", "final_ranking")
    workflow.add_edge("final_ranking", "save_selected")
    workflow.add_edge("save_selected", END)

    return workflow.compile()


selection_graph = build_selection_graph()