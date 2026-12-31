"""Persons: their link to Home Assistant, the PIN and the lock after wrong PINs."""

from __future__ import annotations

from datetime import datetime, timedelta
import hashlib
import hmac
import secrets
from typing import Any

from homeassistant.core import HomeAssistant

from .const import LOCK_AFTER, LOCK_FIRST, LOCK_MAX, PIN_ITERATIONS


def _hash(pin: str, salt: str, iterations: int) -> str:
    return hashlib.pbkdf2_hmac("sha256", pin.encode(), bytes.fromhex(salt), iterations).hex()


async def async_hash_pin(hass: HomeAssistant, pin: str) -> dict[str, Any]:
    """Return what Who stores for a PIN; never the PIN itself."""
    salt = secrets.token_hex(16)
    digest = await hass.async_add_executor_job(_hash, pin, salt, PIN_ITERATIONS)
    return {"hash": digest, "salt": salt, "iter": PIN_ITERATIONS}


async def async_verify_pin(hass: HomeAssistant, pin: str, stored: dict[str, Any] | None) -> bool:
    """Whether the PIN matches what is stored."""
    if not stored:
        return False
    digest = await hass.async_add_executor_job(_hash, pin, stored["salt"], int(stored["iter"]))
    return hmac.compare_digest(digest, stored["hash"])


class PinGuard:
    """Counts wrong PINs per person, across all devices. Kept in memory only."""

    def __init__(self) -> None:
        self._failures: dict[str, int] = {}
        self._until: dict[str, datetime] = {}

    def locked_until(self, person: str, now: datetime) -> datetime | None:
        until = self._until.get(person)
        return until if until and until > now else None

    def failed(self, person: str, now: datetime) -> datetime | None:
        """Count a wrong PIN; return the end of the lock it causes, if any."""
        count = self._failures.get(person, 0) + 1
        self._failures[person] = count
        if count < LOCK_AFTER:
            return None
        seconds = min(LOCK_FIRST * 2 ** (count - LOCK_AFTER), LOCK_MAX)
        self._until[person] = now + timedelta(seconds=seconds)
        return self._until[person]

    def succeeded(self, person: str) -> None:
        self._failures.pop(person, None)
        self._until.pop(person, None)

    def forget(self, person: str) -> None:
        self.succeeded(person)


def ha_persons(hass: HomeAssistant) -> list[dict[str, Any]]:
    """The persons of Home Assistant with name, picture and user."""
    result = []
    for state in hass.states.async_all("person"):
        result.append(
            {
                "entity_id": state.entity_id,
                "name": state.name,
                "picture": state.attributes.get("entity_picture"),
                "user_id": state.attributes.get("user_id"),
            }
        )
    return sorted(result, key=lambda p: p["name"].casefold())


def display_name(hass: HomeAssistant, person: dict[str, Any]) -> str:
    """A person linked to an HA person takes its name; otherwise the stored one."""
    if person.get("ha_person") and (state := hass.states.get(person["ha_person"])):
        return state.name
    return person["name"]


def display_picture(hass: HomeAssistant, person: dict[str, Any]) -> str | None:
    """The picture chosen in Who, else the one of the HA person."""
    if person.get("picture"):
        return person["picture"]
    if person.get("ha_person"):
        state = hass.states.get(person["ha_person"])
        return state.attributes.get("entity_picture") if state else None
    return None
