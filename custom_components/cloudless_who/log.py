"""The log: switches, wrong PINs and changes, in a storage file of its own."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import LOG_KEY, LOG_SIZE, SAVE_DELAY, STORAGE_VERSION


class WhoLog:
    """Keeps the last entries, newest last."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, LOG_KEY)
        self.entries: list[dict[str, Any]] = []
        self._seq = 0

    async def async_load(self) -> None:
        stored = await self._store.async_load() or {}
        self.entries = list(stored.get("entries", []))[-LOG_SIZE:]
        self._seq = max((e.get("n", 0) for e in self.entries), default=0)

    @callback
    def add(self, kind: str, **data: Any) -> dict[str, Any]:
        self._seq += 1
        entry = {"n": self._seq, "ts": dt_util.utcnow().isoformat(), "kind": kind}
        entry.update({k: v for k, v in data.items() if v is not None})
        self.entries.append(entry)
        if len(self.entries) > LOG_SIZE:
            del self.entries[: len(self.entries) - LOG_SIZE]
        self._store.async_delay_save(lambda: {"entries": self.entries}, SAVE_DELAY)
        return entry

    def page(self, limit: int = 200, before: int | None = None) -> list[dict[str, Any]]:
        """Newest first; `before` is the number of an entry to continue below."""
        entries = self.entries if before is None else [e for e in self.entries if e["n"] < before]
        return list(reversed(entries[-limit:]))

    async def async_flush(self) -> None:
        await self._store.async_save({"entries": self.entries})

    async def async_remove(self) -> None:
        await self._store.async_remove()
