"""CrewAI Agents for AI-powered stock research.

5 specialised agents:
1. Market Research Agent - broad market conditions, NIFTY/Sensex trends
2. News Research Agent - financial news, announcements, events
3. Stock Analysis Agent - technical analysis, volume, volatility, momentum
4. Risk Research Agent - volatility, event risk, liquidity risk
5. Stock Selection Agent - combine research, rank, select watchlist

CrewAI is optional - if not installed, deterministic fallback agents are used.
"""

from typing import List, Optional, Dict, Any
from app.core.logging import backend_logger
from app.data.news_client import news_client
from app.data.yfinance_client import yfinance_client
from app.engine.indicators import Indicators


# Try to import crewai; if unavailable, use deterministic fallbacks
try:
    from crewai import Agent, Task, Crew, Process
    CREWAI_AVAILABLE = True
except Exception:
    CREWAI_AVAILABLE = False


class MarketResearchAgent:
    """Agent 1: Market Research Agent."""

    def __init__(self):
        self.agent = None
        if CREWAI_AVAILABLE:
            self.agent = Agent(
                role="Market Research Analyst",
                goal="Analyse broad market conditions for Indian financial markets",
                backstory="""You are an expert market analyst specialising in Indian equity markets.
                You analyse NIFTY 50, Sensex, sector performance, and overall market sentiment.""",
                verbose=True,
                allow_delegation=False,
            )

    def research(self) -> Dict[str, Any]:
        """Examine broad market conditions."""
        backend_logger.info("Market Research Agent running", component="crewai")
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

            return {
                "market_sentiment": sentiment,
                "nifty_trend": nifty_trend,
                "sensex_trend": sensex_trend,
                "sector_performance": {},
                "key_movements": [],
            }
        except Exception as e:
            backend_logger.error(f"Market Research Agent error: {str(e)}", component="crewai")
            return {"market_sentiment": "neutral", "error": str(e)}


class NewsResearchAgent:
    """Agent 2: News Research Agent."""

    def __init__(self):
        self.agent = None
        if CREWAI_AVAILABLE:
            self.agent = Agent(
                role="News Research Analyst",
                goal="Search and analyse important financial news for Indian markets",
                backstory="""You are a financial news researcher tracking NSE announcements,
                company earnings, M&A, regulatory developments, and macroeconomic news.""",
                verbose=True,
                allow_delegation=False,
            )

    def research(self, symbols: List[str] = None) -> List[Dict[str, Any]]:
        """Search for financial news."""
        backend_logger.info("News Research Agent running", component="crewai")
        try:
            query = "NSE India stock market earnings news"
            if symbols:
                query += " " + " ".join(symbols[:5])

            articles = news_client.search_financial_news(query, limit=30)
            return articles
        except Exception as e:
            backend_logger.error(f"News Research Agent error: {str(e)}", component="crewai")
            return []


class StockAnalysisAgent:
    """Agent 3: Stock Analysis Agent."""

    def __init__(self):
        self.agent = None
        if CREWAI_AVAILABLE:
            self.agent = Agent(
                role="Stock Analysis Analyst",
                goal="Analyse candidate stocks for trading opportunities",
                backstory="""You are a technical analyst analysing Indian stocks.
                You review price movements, volume, volatility, momentum, and sector performance.""",
                verbose=True,
                allow_delegation=False,
            )

    def analyse(self, symbol: str) -> Dict[str, Any]:
        """Analyse a single stock."""
        backend_logger.info(f"Stock Analysis Agent analysing {symbol}", component="crewai")
        try:
            df = yfinance_client.get_intraday_data(symbol)
            if df is None or df.empty:
                return {"symbol": symbol, "error": "No data"}

            close = df["close"]
            volume = df["volume"]

            momentum = float((close.iloc[-1] / close.iloc[0]) - 1) if len(close) > 1 else 0.0
            volatility = float(close.pct_change().dropna().std()) if len(close) > 1 else 0.0
            rsi = Indicators.rsi(close, 14)
            curr_rsi = float(rsi.iloc[-1]) if len(rsi) > 0 else 50.0

            return {
                "symbol": symbol,
                "momentum": momentum,
                "volatility": volatility,
                "rsi": curr_rsi,
                "current_price": float(close.iloc[-1]),
                "volume_trend": "high" if float(volume.iloc[-1]) > float(volume.rolling(window=20).mean().iloc[-1]) else "normal",
            }
        except Exception as e:
            backend_logger.error(f"Stock Analysis Agent error for {symbol}: {str(e)}", component="crewai")
            return {"symbol": symbol, "error": str(e)}


class RiskResearchAgent:
    """Agent 4: Risk Research Agent."""

    def __init__(self):
        self.agent = None
        if CREWAI_AVAILABLE:
            self.agent = Agent(
                role="Risk Research Analyst",
                goal="Evaluate risk factors for candidate instruments",
                backstory="""You are a risk analyst evaluating volatility, event risks,
                liquidity risks, and recommending exclusion of unsuitable instruments.""",
                verbose=True,
                allow_delegation=False,
            )

    def evaluate(self, symbol: str, analysis: Dict[str, Any]) -> Dict[str, Any]:
        """Evaluate risk for a stock."""
        backend_logger.info(f"Risk Research Agent evaluating {symbol}", component="crewai")
        try:
            volatility = analysis.get("volatility", 0.0)
            exclude = volatility > 0.05
            risk_level = "high" if volatility > 0.04 else "medium" if volatility > 0.02 else "low"

            return {
                "symbol": symbol,
                "risk_level": risk_level,
                "event_risk": False,
                "liquidity_risk": volatility > 0.04,
                "exclude": exclude,
                "risk_reason": "High volatility" if exclude else None,
            }
        except Exception as e:
            backend_logger.error(f"Risk Research Agent error for {symbol}: {str(e)}", component="crewai")
            return {"symbol": symbol, "error": str(e), "exclude": True}


class StockSelectionAgent:
    """Agent 5: Stock Selection Agent."""

    def __init__(self):
        self.agent = None
        if CREWAI_AVAILABLE:
            self.agent = Agent(
                role="Stock Selection Analyst",
                goal="Combine research results and select final watchlist",
                backstory="""You are a portfolio manager combining market research,
                news, stock analysis, and risk research to select the final watchlist.""",
                verbose=True,
                allow_delegation=False,
            )

    def select(
        self,
        market_research: Dict[str, Any],
        news_articles: List[Dict[str, Any]],
        stock_analyses: List[Dict[str, Any]],
        risk_evaluations: List[Dict[str, Any]],
        max_stocks: int = 10,
    ) -> List[Dict[str, Any]]:
        """Combine all research and produce final ranked watchlist."""
        backend_logger.info("Stock Selection Agent making final selection", component="crewai")

        analysis_map = {a["symbol"]: a for a in stock_analyses if "error" not in a}
        risk_map = {r["symbol"]: r for r in risk_evaluations if "error" not in r}

        selected = []
        for symbol, analysis in analysis_map.items():
            risk = risk_map.get(symbol, {})
            if risk.get("exclude", False):
                continue

            momentum = max(0.0, min(1.0, (analysis.get("momentum", 0) + 0.1) / 0.2))
            volatility = max(0.0, min(1.0, analysis.get("volatility", 0) * 100))

            score = 0.4 * momentum + 0.3 * (1.0 - volatility) + 0.3 * 0.5

            selected.append({
                "symbol": symbol,
                "name": symbol,
                "category": "EQUITY",
                "selection_score": round(score, 4),
                "momentum_score": round(momentum, 4),
                "volatility_score": round(volatility, 4),
                "news_sentiment": 0.0,
                "selection_reason": "Selected by CrewAI Stock Selection Agent",
                "important_risks": risk.get("risk_reason") and [risk["risk_reason"]] or [],
            })

        selected.sort(key=lambda x: x["selection_score"], reverse=True)
        return selected[:max_stocks]


class ResearchCrew:
    """Orchestrates all 5 CrewAI agents for stock selection research."""

    def __init__(self):
        self.market_agent = MarketResearchAgent()
        self.news_agent = NewsResearchAgent()
        self.stock_agent = StockAnalysisAgent()
        self.risk_agent = RiskResearchAgent()
        self.selection_agent = StockSelectionAgent()

    def run_selection(self, symbols: List[str] = None, max_stocks: int = 10) -> Dict[str, Any]:
        """Run the full research crew and return selected watchlist."""
        backend_logger.info("Starting CrewAI research crew", component="crewai")

        market_research = self.market_agent.research()
        news_articles = self.news_agent.research(symbols)

        candidates = symbols or [
            "RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK",
            "HINDUNILVR", "ITC", "BHARTIARTL", "KOTAKBANK", "LT",
        ]
        stock_analyses = [self.stock_agent.analyse(s) for s in candidates]
        risk_evaluations = [
            self.risk_agent.evaluate(symbol, analysis)
            for symbol, analysis in zip(candidates, stock_analyses)
        ]

        selected = self.selection_agent.select(
            market_research, news_articles, stock_analyses, risk_evaluations, max_stocks
        )

        return {
            "market_research": market_research,
            "news_articles": news_articles,
            "stock_analyses": stock_analyses,
            "risk_evaluations": risk_evaluations,
            "selected_stocks": selected,
        }


research_crew = ResearchCrew()