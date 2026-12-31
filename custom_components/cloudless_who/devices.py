"""Devices: finding them again and the unlocks by PIN."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from .const import ACTION_UNLOCK_LIMIT, VALID_ACTION, VALID_MINUTES
from .model import new_device_id


@dataclass(slots=True)
class Unlock:
    """A person unlocked by PIN at one device and login."""

    person: str
    mode: str
    until: datetime | None

    def valid(self, now: datetime) -> bool:
        return self.until is None or self.until > now


class Unlocks:
    """Unlocks in memory, bound to device and login. A restart ends all of them."""

    def __init__(self) -> None:
        self._items: dict[tuple[str, str], Unlock] = {}

    def grant(self, device: str, token: str, person: str, pin_valid: dict[str, Any], now: datetime) -> Unlock:
        mode = pin_valid.get("mode", VALID_MINUTES)
        if mode == VALID_ACTION:
            until: datetime | None = now + ACTION_UNLOCK_LIMIT
        elif mode == VALID_MINUTES:
            until = now + timedelta(minutes=int(pin_valid.get("minutes") or 5))
        else:
            until = None
        unlock = Unlock(person, mode, until)
        self._items[(device, token)] = unlock
        return unlock

    def get(self, device: str, token: str | None, person: str, now: datetime) -> Unlock | None:
        if token is None:
            return None
        unlock = self._items.get((device, token))
        if unlock is None:
            return None
        if unlock.person != person or not unlock.valid(now):
            self._items.pop((device, token), None)
            return None
        return unlock

    def use(self, device: str, token: str) -> bool:
        """Use an unlock for one action; return whether it ended."""
        unlock = self._items.get((device, token))
        if unlock is not None and unlock.mode == VALID_ACTION:
            del self._items[(device, token)]
            return True
        return False

    def expire(self, now: datetime) -> bool:
        """Drop unlocks whose time is over; return whether there were any."""
        keys = [k for k, v in self._items.items() if not v.valid(now)]
        for key in keys:
            del self._items[key]
        return bool(keys)

    def end(self, device: str, token: str | None = None) -> bool:
        """End the unlocks of a device, or of one of its logins."""
        keys = [k for k in self._items if k[0] == device and (token is None or k[1] == token)]
        for key in keys:
            del self._items[key]
        return bool(keys)

    def end_person(self, person: str) -> None:
        for key in [k for k, v in self._items.items() if v.person == person]:
            del self._items[key]


def find_device(devices: dict[str, dict[str, Any]], token: str, client_id: str | None, user: str) -> dict | None:
    """Find a device by its login, else by the ID in the browser, but only for the same HA user."""
    for device in devices.values():
        if token in device["tokens"]:
            return device
    if client_id:
        for device in devices.values():
            if client_id in device["client_ids"] and device.get("user") == user:
                return device
    return None


def new_device(name: str, user: str, person: str | None, now: datetime) -> dict[str, Any]:
    return {
        "id": new_device_id(),
        "name": name,
        "client_ids": [],
        "tokens": [],
        "user": user,
        "persons": None,
        "default": person,
        "main": None,
        "return_after": None,
        "pin_valid": None,
        "elevate": None,
        "overlay": None,
        "active": person,
        "last_seen": now.isoformat(),
        "last_activity": now.isoformat(),
    }
