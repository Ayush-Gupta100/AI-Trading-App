import time
from typing import Any, Optional, Dict
from threading import Lock


class DataCache:
    """Thread-safe in-memory cache for market data and intermediate results."""

    def __init__(self, default_ttl_seconds: int = 60):
        self._cache: Dict[str, Any] = {}
        self._ttl: Dict[str, float] = {}
        self._lock = Lock()
        self.default_ttl = default_ttl_seconds

    def get(self, key: str) -> Optional[Any]:
        with self._lock:
            if key not in self._cache:
                return None
            if time.time() > self._ttl.get(key, 0):
                del self._cache[key]
                del self._ttl[key]
                return None
            return self._cache[key]

    def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None):
        ttl = ttl_seconds if ttl_seconds is not None else self.default_ttl
        with self._lock:
            self._cache[key] = value
            self._ttl[key] = time.time() + ttl

    def delete(self, key: str):
        with self._lock:
            self._cache.pop(key, None)
            self._ttl.pop(key, None)

    def clear(self):
        with self._lock:
            self._cache.clear()
            self._ttl.clear()


data_cache = DataCache(default_ttl_seconds=60)