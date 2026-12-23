import asyncio
import time

from app.clients.rate_limit import RateLimiter


async def test_first_call_immediate_and_spacing() -> None:
    limiter = RateLimiter(0.05)
    start = time.monotonic()
    await limiter.acquire()
    first_elapsed = time.monotonic() - start
    assert first_elapsed < 0.05
    await limiter.acquire()
    await limiter.acquire()
    elapsed = time.monotonic() - start
    assert elapsed >= 0.09


async def test_concurrent_acquires_are_spaced() -> None:
    limiter = RateLimiter(0.05)
    start = time.monotonic()
    await asyncio.gather(limiter.acquire(), limiter.acquire(), limiter.acquire())
    assert time.monotonic() - start >= 0.09


async def test_zero_interval_no_wait() -> None:
    limiter = RateLimiter(0)
    start = time.monotonic()
    for _ in range(5):
        await limiter.acquire()
    assert time.monotonic() - start < 0.05
