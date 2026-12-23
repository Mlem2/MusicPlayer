import asyncio
import time


class RateLimiter:
    """Serialize callers, guaranteeing at least `min_interval_seconds` between acquisitions."""

    def __init__(self, min_interval_seconds: float) -> None:
        self.min_interval_seconds = min_interval_seconds
        self._lock = asyncio.Lock()
        self._last_acquired_at: float | None = None

    async def acquire(self) -> None:
        if self.min_interval_seconds <= 0:
            return
        async with self._lock:
            if self._last_acquired_at is not None:
                wait = self._last_acquired_at + self.min_interval_seconds - time.monotonic()
                if wait > 0:
                    await asyncio.sleep(wait)
            self._last_acquired_at = time.monotonic()
