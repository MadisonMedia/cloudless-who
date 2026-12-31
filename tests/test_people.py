"""PIN hash and the lock after wrong PINs."""

from __future__ import annotations

from datetime import timedelta

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from custom_components.cloudless_who.people import PinGuard, async_hash_pin, async_verify_pin


async def test_pin_hash(hass: HomeAssistant) -> None:
    stored = await async_hash_pin(hass, "1234")
    assert "1234" not in str(stored)
    assert await async_verify_pin(hass, "1234", stored)
    assert not await async_verify_pin(hass, "4321", stored)
    assert not await async_verify_pin(hass, "1234", None)
    # Each PIN gets its own salt.
    assert (await async_hash_pin(hass, "1234"))["hash"] != stored["hash"]


def test_lock_grows() -> None:
    guard = PinGuard()
    now = dt_util.utcnow()
    for _ in range(4):
        assert guard.failed("p", now) is None
    assert guard.locked_until("p", now) is None
    assert guard.failed("p", now) == now + timedelta(seconds=30)
    assert guard.failed("p", now) == now + timedelta(seconds=60)
    assert guard.failed("p", now) == now + timedelta(seconds=120)
    for _ in range(20):
        until = guard.failed("p", now)
    assert until == now + timedelta(hours=1)
    assert guard.locked_until("p", now) == until
    assert guard.locked_until("p", until) is None
    # Other persons are not affected; a right PIN resets the count.
    assert guard.locked_until("q", now) is None
    guard.succeeded("p")
    assert guard.failed("p", now) is None
