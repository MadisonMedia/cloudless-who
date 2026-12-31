"""Storage of Cloudless Who in .storage/cloudless_who.data."""

from __future__ import annotations

import copy
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DEFAULT_SETTINGS, SAVE_DELAY, STORAGE_KEY, STORAGE_VERSION


def empty() -> dict[str, Any]:
    return {"persons": {}, "rights": {}, "devices": {}, "rooms": {}, "settings": copy.deepcopy(DEFAULT_SETTINGS)}


def normalize(data: dict[str, Any] | None) -> dict[str, Any]:
    """Fill in what an older or empty file lacks."""
    result = empty()
    if data:
        for key in ("persons", "rights", "devices", "rooms"):
            result[key] = dict(data.get(key) or {})
        result["settings"] = {**result["settings"], **(data.get("settings") or {})}
        result["initialized"] = bool(data.get("initialized"))
    return result


class WhoStore:
    """Loads and saves the data; saving waits a moment to collect changes."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.data: dict[str, Any] = empty()

    async def async_load(self) -> dict[str, Any]:
        self.data = normalize(await self._store.async_load())
        return self.data

    @callback
    def save(self) -> None:
        self._store.async_delay_save(lambda: self.data, SAVE_DELAY)

    async def async_flush(self) -> None:
        await self._store.async_save(self.data)

    async def async_remove(self) -> None:
        await self._store.async_remove()
