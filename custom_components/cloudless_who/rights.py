"""The register of functions and the check of rights."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from homeassistant.core import HomeAssistant, callback

from .const import ALLOW, DATA_FUNCTIONS, DENY, PIN, PIN_FUNCTIONS
from .model import FUNCTION_SCHEMA


@dataclass(frozen=True, slots=True)
class Function:
    """A function a building block announced, for example cloudless_mixtape.rate."""

    key: str
    domain: str
    name: dict[str, str]
    default: str
    admin: bool

    def as_dict(self) -> dict[str, Any]:
        return {"key": self.key, "domain": self.domain, "name": self.name, "default": self.default, "admin": self.admin}


class FunctionRegistry:
    """All announced functions. Building blocks announce theirs when they start."""

    def __init__(self) -> None:
        self._functions: dict[str, Function] = {}
        self._listeners: list[Callable[[], None]] = []

    def get(self, key: str) -> Function | None:
        return self._functions.get(key)

    def all(self) -> list[Function]:
        return sorted(self._functions.values(), key=lambda f: (f.domain, f.key))

    @callback
    def register(self, domain: str, functions: list[dict[str, Any]]) -> Callable[[], None]:
        """Announce the functions of a building block; return a callable that takes them back."""
        keys = []
        for raw in functions:
            item = FUNCTION_SCHEMA(raw)
            name = item["name"] if isinstance(item["name"], dict) else {"en": item["name"]}
            key = f"{domain}.{item['key']}"
            self._functions[key] = Function(key, domain, name, item["default"], item["admin"])
            keys.append(key)
        self._changed()

        @callback
        def unregister() -> None:
            for key in keys:
                self._functions.pop(key, None)
            self._changed()

        return unregister

    @callback
    def listen(self, listener: Callable[[], None]) -> Callable[[], None]:
        self._listeners.append(listener)
        return lambda: self._listeners.remove(listener)

    def _changed(self) -> None:
        for listener in list(self._listeners):
            listener()


def registry(hass: HomeAssistant) -> FunctionRegistry:
    """The register, created on first use."""
    if DATA_FUNCTIONS not in hass.data:
        hass.data[DATA_FUNCTIONS] = FunctionRegistry()
    return hass.data[DATA_FUNCTIONS]


def evaluate(
    function: Function | None,
    person: dict[str, Any] | None,
    level: str | None,
    *,
    user_admin: bool,
    elevate: bool,
    has_pin: bool,
    unlocked: bool,
) -> tuple[str, str]:
    """Decide a check. Returns the result (allow, pin, deny) and the reason.

    `level` is the person's own entry for the function, None for the function's default.
    """
    if function is None:
        return DENY, "unknown_function"
    if person is None:
        # Without a person the rule without Who applies.
        if function.admin and not user_admin:
            return DENY, "admin_only"
        return ALLOW, "no_person"
    result = level or function.default
    if person.get("admin"):
        result = ALLOW
    if result == DENY:
        return DENY, "denied"
    needs_pin = False
    reason = "allowed"
    if function.admin and not user_admin:
        # The HA user is the upper limit, unless the device lets a person go beyond it with the PIN.
        if not elevate:
            return DENY, "ceiling"
        needs_pin = True
        reason = "ceiling_pin"
    if result == PIN and person.get("pin_mode") == PIN_FUNCTIONS:
        needs_pin = True
        reason = "pin"
    if not needs_pin:
        return ALLOW, reason
    if not has_pin:
        return DENY, "no_pin"
    if unlocked:
        return ALLOW, "unlocked"
    return PIN, reason
