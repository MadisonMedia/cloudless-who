"""Listeners for changes. They live apart from the config entry, so a reload of Who does not lose them."""

from __future__ import annotations

from collections import Counter
from collections.abc import Callable
import logging

from homeassistant.core import HomeAssistant, callback

from .const import DATA_LISTENERS

_LOGGER = logging.getLogger(__name__)


class Listeners:
    """Everyone who wants to know about changes, whether Who is loaded or not."""

    def __init__(self) -> None:
        self._listeners: list[Callable[[], None]] = []
        # Logins with an open page.
        self.connected: Counter[str] = Counter()

    @callback
    def add(self, listener: Callable[[], None]) -> Callable[[], None]:
        self._listeners.append(listener)

        @callback
        def unsub() -> None:
            if listener in self._listeners:
                self._listeners.remove(listener)

        return unsub

    @callback
    def notify(self) -> None:
        for listener in list(self._listeners):
            try:
                listener()
            except Exception:
                _LOGGER.exception("Error in a Cloudless Who listener")


def listeners(hass: HomeAssistant) -> Listeners:
    """The listeners, created on first use."""
    if DATA_LISTENERS not in hass.data:
        hass.data[DATA_LISTENERS] = Listeners()
    return hass.data[DATA_LISTENERS]
