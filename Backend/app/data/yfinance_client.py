import time
import socket
import yfinance as yf
import pandas as pd
from typing import Optional, Dict, Any, List
from datetime import datetime, timedelta
from app.core.timezone import now_india, to_india, INDIA_TZ
from app.core.logging import backend_logger

# Prevent yfinance socket calls from hanging indefinitely (Render request killer)
socket.setdefaulttimeout(12)

# Symbol mapping: Indian stocks need .NS suffix for yfinance
INDEX_SYMBOLS = {
    "NIFTY": "^NSEI",
    "SENSEX": "^BSESN",
    "BANKNIFTY": "^NSEBANK",
}


def to_yfinance_symbol(symbol: str) -> str:
    """Convert Indian stock symbol to yfinance format."""
    if symbol in INDEX_SYMBOLS:
        return INDEX_SYMBOLS[symbol]
    if "^" in symbol:
        return symbol
    if not symbol.endswith(".NS") and not symbol.endswith(".BO"):
        return f"{symbol}.NS"
    return symbol


def from_yfinance_symbol(symbol: str) -> str:
    """Convert yfinance symbol back to Indian symbol."""
    if symbol.endswith(".NS"):
        return symbol[:-3]
    if symbol.endswith(".BO"):
        return symbol[:-3]
    return symbol


class YFinanceClient:
    """Client for fetching market data from Yahoo Finance with caching."""

    def __init__(self):
        self._cache: Dict[str, Any] = {}
        self._cache_ttl: Dict[str, float] = {}
        self.cache_duration_seconds = 60  # Cache intraday data for 60 seconds

    def _is_cache_valid(self, key: str) -> bool:
        if key not in self._cache_ttl:
            return False
        return time.time() < self._cache_ttl[key]

    def _set_cache(self, key: str, data: Any, ttl_seconds: int = None):
        self._cache[key] = data
        ttl = ttl_seconds if ttl_seconds is not None else self.cache_duration_seconds
        self._cache_ttl[key] = time.time() + ttl

    def get_latest_price(self, symbol: str) -> Optional[float]:
        """Get the latest price for a symbol."""
        yf_symbol = to_yfinance_symbol(symbol)
        cache_key = f"price:{yf_symbol}"

        if self._is_cache_valid(cache_key):
            return self._cache[cache_key]

        try:
            ticker = yf.Ticker(yf_symbol)
            data = ticker.history(period="1d", interval="1m")
            if data.empty:
                # Try daily
                data = ticker.history(period="5d", interval="1d")
            if data.empty:
                backend_logger.warning(
                    f"No price data for {symbol} ({yf_symbol})",
                    component="yfinance",
                )
                return None
            latest_close = float(data["Close"].iloc[-1])
            self._set_cache(cache_key, latest_close)
            return latest_close
        except Exception as e:
            backend_logger.error(
                f"Error fetching price for {symbol}: {str(e)}",
                component="yfinance",
                details={"symbol": symbol, "yf_symbol": yf_symbol},
            )
            return None

    def get_historical_data(
        self,
        symbol: str,
        period: str = "5d",
        interval: str = "5m",
    ) -> Optional[pd.DataFrame]:
        """Get historical OHLCV data."""
        yf_symbol = to_yfinance_symbol(symbol)
        cache_key = f"hist:{yf_symbol}:{period}:{interval}"

        if self._is_cache_valid(cache_key):
            return self._cache[cache_key]

        try:
            ticker = yf.Ticker(yf_symbol)
            data = ticker.history(period=period, interval=interval)
            if data.empty:
                backend_logger.warning(
                    f"No historical data for {symbol} ({yf_symbol})",
                    component="yfinance",
                )
                return None
            data = data.reset_index()
            data.columns = [str(c).lower() for c in data.columns]
            if "datetime" in data.columns:
                data.rename(columns={"datetime": "timestamp"}, inplace=True)
            elif "date" in data.columns:
                data.rename(columns={"date": "timestamp"}, inplace=True)
            data["timestamp"] = data["timestamp"].apply(lambda x: to_india(x) if x.tzinfo is None else x.tz_convert(INDIA_TZ))
            data["symbol"] = symbol
            data["interval"] = interval
            self._set_cache(cache_key, data, ttl_seconds=300)
            return data
        except Exception as e:
            backend_logger.error(
                f"Error fetching historical data for {symbol}: {str(e)}",
                component="yfinance",
                details={"symbol": symbol, "yf_symbol": yf_symbol},
            )
            return None

    def get_intraday_data(self, symbol: str) -> Optional[pd.DataFrame]:
        """Get latest intraday data for trading decisions."""
        return self.get_historical_data(symbol, period="1d", interval="5m")

    def get_index_data(self, index_name: str) -> Optional[pd.DataFrame]:
        """Get index data (NIFTY, SENSEX)."""
        if index_name not in INDEX_SYMBOLS:
            return None
        return self.get_historical_data(index_name, period="5d", interval="1d")

    def get_multiple_prices(self, symbols: List[str]) -> Dict[str, Optional[float]]:
        """Get latest prices for multiple symbols."""
        results = {}
        for symbol in symbols:
            results[symbol] = self.get_latest_price(symbol)
        return results

    def clear_cache(self):
        self._cache.clear()
        self._cache_ttl.clear()


yfinance_client = YFinanceClient()