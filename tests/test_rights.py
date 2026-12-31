"""The check of rights, step by step."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
import pytest

from custom_components.cloudless_who.rights import Function, FunctionRegistry, evaluate

RATE = Function("cloudless_mixtape.rate", "cloudless_mixtape", {"en": "Rate"}, "allow", False)
ADMIN = Function("cloudless_mixtape.settings", "cloudless_mixtape", {"en": "Settings"}, "allow", True)
REGINA = {"id": "p_1", "admin": False, "pin_mode": "functions"}


def _eval(function=RATE, person=REGINA, level=None, **kw):
    args = {"user_admin": False, "elevate": False, "has_pin": True, "unlocked": False, **kw}
    return evaluate(function, person, level, **args)


@pytest.mark.parametrize(
    ("kwargs", "expected"),
    [
        ({"function": None}, ("deny", "unknown_function")),
        ({"person": None}, ("allow", "no_person")),
        ({"person": None, "function": ADMIN}, ("deny", "admin_only")),
        ({"person": None, "function": ADMIN, "user_admin": True}, ("allow", "no_person")),
        ({}, ("allow", "allowed")),
        ({"level": "deny"}, ("deny", "denied")),
        ({"level": "pin"}, ("pin", "pin")),
        ({"level": "pin", "unlocked": True}, ("allow", "unlocked")),
        ({"level": "pin", "has_pin": False}, ("deny", "no_pin")),
        ({"level": "pin", "person": {**REGINA, "pin_mode": "none"}}, ("allow", "allowed")),
        ({"level": "pin", "person": {**REGINA, "pin_mode": "login"}}, ("allow", "allowed")),
        ({"level": "deny", "person": {**REGINA, "admin": True}}, ("allow", "allowed")),
        # The HA user is the upper limit unless the device allows going beyond it with the PIN.
        ({"function": ADMIN}, ("deny", "ceiling")),
        ({"function": ADMIN, "user_admin": True}, ("allow", "allowed")),
        ({"function": ADMIN, "elevate": True}, ("pin", "ceiling_pin")),
        ({"function": ADMIN, "elevate": True, "unlocked": True}, ("allow", "unlocked")),
        ({"function": ADMIN, "elevate": True, "has_pin": False}, ("deny", "no_pin")),
        ({"function": ADMIN, "person": {**REGINA, "admin": True}}, ("deny", "ceiling")),
    ],
)
def test_evaluate(kwargs, expected) -> None:
    assert _eval(**kwargs) == expected


async def test_registry(hass: HomeAssistant) -> None:
    registry = FunctionRegistry()
    calls = []
    registry.listen(lambda: calls.append(1))
    unregister = registry.register(
        "cloudless_mixtape",
        [
            {"key": "rate", "name": {"de": "Bewerten", "en": "Rate"}, "default": "pin"},
            {"key": "listen", "name": "Listen"},
        ],
    )
    assert registry.get("cloudless_mixtape.rate").default == "pin"
    assert registry.get("cloudless_mixtape.listen").name == {"en": "Listen"}
    assert [f.key for f in registry.all()] == ["cloudless_mixtape.listen", "cloudless_mixtape.rate"]
    unregister()
    assert registry.all() == []
    assert len(calls) == 2
