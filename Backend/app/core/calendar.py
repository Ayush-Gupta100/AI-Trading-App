from datetime import datetime, date, timedelta
from typing import List, Optional
from app.core.timezone import (
    now_india, is_market_day, is_market_open, is_market_closed,
    time_to_market_open, time_to_market_close, next_five_minute_boundary,
    INDIA_TZ,
)
from app.core.config import settings


class MarketCalendar:
    """Manages NSE market calendar and trading session logic."""

    def __init__(self):
        self.holidays = set(settings.NSE_HOLIDAYS)
        self.weekdays = set(settings.MARKET_WEEKDAYS)
        self.open_time = settings.MARKET_OPEN_TIME
        self.close_time = settings.MARKET_CLOSE_TIME

    def is_trading_day(self, dt: Optional[datetime] = None) -> bool:
        return is_market_day(dt)

    def is_open(self, dt: Optional[datetime] = None) -> bool:
        return is_market_open(dt)

    def is_closed(self, dt: Optional[datetime] = None) -> bool:
        return is_market_closed(dt)

    def get_market_status(self) -> dict:
        now = now_india()
        return {
            "is_open": self.is_open(now),
            "is_trading_day": self.is_trading_day(now),
            "current_time": now.strftime("%Y-%m-%d %H:%M:%S %Z"),
            "market_open": self.open_time,
            "market_close": self.close_time,
            "time_to_open": str(time_to_market_open(now)) if time_to_market_open(now) else None,
            "time_to_close": str(time_to_market_close(now)) if time_to_market_close(now) else None,
            "timezone": str(INDIA_TZ),
        }

    def next_execution_time(self, interval_minutes: int = 5) -> datetime:
        return next_five_minute_boundary(interval_minutes=interval_minutes)

    def add_holiday(self, date_str: str):
        self.holidays.add(date_str)

    def remove_holiday(self, date_str: str):
        self.holidays.discard(date_str)


market_calendar = MarketCalendar()