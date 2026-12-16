from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from typing import Optional
from app.core.config import settings

INDIA_TZ = ZoneInfo(settings.MARKET_TIMEZONE)
UTC_TZ = ZoneInfo("UTC")


def now_india() -> datetime:
    """Return current time in Asia/Kolkata timezone."""
    return datetime.now(INDIA_TZ)


def now_utc() -> datetime:
    """Return current time in UTC."""
    return datetime.now(UTC_TZ)


def to_india(dt: datetime) -> datetime:
    """Convert a datetime to India timezone."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC_TZ)
    return dt.astimezone(INDIA_TZ)


def to_utc(dt: datetime) -> datetime:
    """Convert a datetime to UTC."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=INDIA_TZ)
    return dt.astimezone(UTC_TZ)


def parse_time_str(time_str: str) -> time:
    """Parse HH:MM string to time object."""
    parts = time_str.split(":")
    return time(int(parts[0]), int(parts[1]))


def market_open_time() -> time:
    return parse_time_str(settings.MARKET_OPEN_TIME)


def market_close_time() -> time:
    return parse_time_str(settings.MARKET_CLOSE_TIME)


def is_market_day(dt: Optional[datetime] = None) -> bool:
    """Check if the given date is a trading day (weekday, not a holiday)."""
    if dt is None:
        dt = now_india()
    india_dt = to_india(dt)

    # Weekend check
    if india_dt.weekday() not in settings.MARKET_WEEKDAYS:
        return False

    # Holiday check
    date_str = india_dt.strftime("%Y-%m-%d")
    if date_str in settings.NSE_HOLIDAYS:
        return False

    return True


def is_market_open(dt: Optional[datetime] = None) -> bool:
    """Check if the market is currently open."""
    if dt is None:
        dt = now_india()
    india_dt = to_india(dt)

    if not is_market_day(india_dt):
        return False

    open_time = market_open_time()
    close_time = market_close_time()
    current_time = india_dt.time()

    return open_time <= current_time < close_time


def is_market_closed(dt: Optional[datetime] = None) -> bool:
    return not is_market_open(dt)


def time_to_market_open(dt: Optional[datetime] = None) -> Optional[timedelta]:
    """Time remaining until market opens."""
    if dt is None:
        dt = now_india()
    india_dt = to_india(dt)

    if not is_market_day(india_dt):
        # Find next market day
        next_day = india_dt + timedelta(days=1)
        while not is_market_day(next_day):
            next_day += timedelta(days=1)
        open_dt = datetime.combine(next_day.date(), market_open_time(), tzinfo=INDIA_TZ)
        return open_dt - india_dt

    open_dt = datetime.combine(india_dt.date(), market_open_time(), tzinfo=INDIA_TZ)
    if india_dt.time() < market_open_time():
        return open_dt - india_dt
    return None


def time_to_market_close(dt: Optional[datetime] = None) -> Optional[timedelta]:
    """Time remaining until market closes."""
    if dt is None:
        dt = now_india()
    india_dt = to_india(dt)

    close_dt = datetime.combine(india_dt.date(), market_close_time(), tzinfo=INDIA_TZ)
    if india_dt.time() < market_close_time():
        return close_dt - india_dt
    return None


def next_five_minute_boundary(dt: Optional[datetime] = None, interval_minutes: int = 5) -> datetime:
    """Get the next 5-minute (or configured interval) boundary."""
    if dt is None:
        dt = now_india()
    india_dt = to_india(dt)

    minute = (india_dt.minute // interval_minutes + 1) * interval_minutes
    if minute >= 60:
        next_dt = india_dt + timedelta(hours=1)
        next_dt = next_dt.replace(minute=0, second=0, microsecond=0)
    else:
        next_dt = india_dt.replace(minute=minute, second=0, microsecond=0)

    return next_dt


def format_india_dt(dt: datetime) -> str:
    india_dt = to_india(dt)
    return india_dt.strftime("%Y-%m-%d %H:%M:%S %Z")