from typing import List, Optional
import os
from dotenv import load_dotenv

load_dotenv()


def _parse_int_list(env_value: Optional[str], default: str) -> List[int]:
    if env_value:
        return [int(x.strip()) for x in env_value.split(",") if x.strip()]
    return [int(x.strip()) for x in default.split(",") if x.strip()]


def _parse_str_list(env_value: Optional[str], default: str) -> List[str]:
    if env_value:
        return [x.strip() for x in env_value.split(",") if x.strip()]
    return [x.strip() for x in default.split(",") if x.strip()]


class Settings:
    """Application settings loaded from environment variables."""

    def __init__(self):
        # Database
        self.DATABASE_URL: str = os.getenv(
            "DATABASE_URL",
            "postgresql://postgres:postgres@localhost:5432/paper_trading",
        )

        # API
        self.API_HOST: str = os.getenv("API_HOST", "0.0.0.0")
        self.API_PORT: int = int(os.getenv("API_PORT", "8000"))
        self.API_RELOAD: bool = os.getenv("API_RELOAD", "false").lower() == "true"

        # LLM
        self.OPENAI_API_KEY: Optional[str] = os.getenv("OPENAI_API_KEY")
        self.OPENROUTER_API_KEY: Optional[str] = os.getenv("OPENROUTER_API_KEY")
        self.LLM_BASE_URL: str = os.getenv("LLM_BASE_URL", "https://openrouter.ai/api/v1")
        self.LLM_MODEL: str = os.getenv("LLM_MODEL", "gpt-4o-mini")
        self.LLM_TEMPERATURE: float = float(os.getenv("LLM_TEMPERATURE", "0.1"))

        # News
        self.NEWS_API_KEY: Optional[str] = os.getenv("NEWS_API_KEY")

        # Trading
        self.INITIAL_CAPITAL: float = float(os.getenv("INITIAL_CAPITAL", "100000.0"))
        self.BASE_CURRENCY: str = os.getenv("BASE_CURRENCY", "INR")

        # Market
        self.MARKET_TIMEZONE: str = os.getenv("MARKET_TIMEZONE", "Asia/Kolkata")
        self.MARKET_OPEN_TIME: str = os.getenv("MARKET_OPEN_TIME", "09:15")
        self.MARKET_CLOSE_TIME: str = os.getenv("MARKET_CLOSE_TIME", "15:30")
        self.MARKET_WEEKDAYS: List[int] = _parse_int_list(
            os.getenv("MARKET_WEEKDAYS"), "0,1,2,3,4"
        )
        self.NSE_HOLIDAYS: List[str] = _parse_str_list(
            os.getenv("NSE_HOLIDAYS"), ""
        )

        # Selection schedule
        self.SELECTION_TIME_1: str = os.getenv("SELECTION_TIME_1", "08:30")
        self.SELECTION_TIME_2: str = os.getenv("SELECTION_TIME_2", "13:00")

        # Trading loop
        self.TRADING_INTERVAL_MINUTES: int = int(os.getenv("TRADING_INTERVAL_MINUTES", "5"))
        self.WORKER_LOOP_SLEEP_SECONDS: int = int(os.getenv("WORKER_LOOP_SLEEP_SECONDS", "30"))

        # Risk management
        self.MAX_ALLOCATION_PER_STOCK: float = float(os.getenv("MAX_ALLOCATION_PER_STOCK", "0.10"))
        self.MAX_PORTFOLIO_EXPOSURE: float = float(os.getenv("MAX_PORTFOLIO_EXPOSURE", "0.80"))
        self.MAX_POSITIONS: int = int(os.getenv("MAX_POSITIONS", "5"))
        self.STOP_LOSS_PCT: float = float(os.getenv("STOP_LOSS_PCT", "0.02"))
        self.TAKE_PROFIT_PCT: float = float(os.getenv("TAKE_PROFIT_PCT", "0.04"))
        self.MAX_DAILY_LOSS_PCT: float = float(os.getenv("MAX_DAILY_LOSS_PCT", "0.03"))
        self.MAX_INSTRUMENT_EXPOSURE: float = float(os.getenv("MAX_INSTRUMENT_EXPOSURE", "0.15"))
        self.RISK_PER_TRADE_PCT: float = float(os.getenv("RISK_PER_TRADE_PCT", "0.015"))

        # Selection
        self.MAX_SELECTED_STOCKS: int = int(os.getenv("MAX_SELECTED_STOCKS", "10"))
        self.MIN_MOMENTUM_SCORE: float = float(os.getenv("MIN_MOMENTUM_SCORE", "0.3"))
        self.MAX_VOLATILITY_SCORE: float = float(os.getenv("MAX_VOLATILITY_SCORE", "0.7"))

        # Logging
        self.LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
        self.LOG_RETENTION_DAYS: int = int(os.getenv("LOG_RETENTION_DAYS", "30"))

        # Render
        self.RENDER: bool = os.getenv("RENDER", "false").lower() == "true"

    def llm_api_key(self) -> Optional[str]:
        """Return the API key for the configured LLM base URL."""
        if "openrouter" in (self.LLM_BASE_URL or "").lower():
            return self.OPENROUTER_API_KEY
        return self.OPENAI_API_KEY

    def llm_client_kwargs(self) -> dict:
        """Kwargs for constructing an OpenAI-compatible LLM client."""
        return {
            "model": self.LLM_MODEL,
            "temperature": self.LLM_TEMPERATURE,
            "api_key": self.llm_api_key(),
            "base_url": self.LLM_BASE_URL,
        }


settings = Settings()