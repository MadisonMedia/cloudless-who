"""Public Python interface of Cloudless Who for the other Cloudless building blocks.

A building block lists `cloudless_who` in `after_dependencies` and checks `"cloudless_who" in hass.data`
before it calls anything here. Without Who it works only for the active HA user.

    from custom_components.cloudless_who import api as who

    who.async_register_functions(hass, "cloudless_mixtape", [
        {"key": "rate", "name": {"de": "Bewerten", "en": "Rate"}, "default": "allow"},
    ])
    await who.async_require(hass, user_id, connection.refresh_token_id, "cloudless_mixtape.rate")
"""

from __future__ import annotations

from collections.abc import Callable
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant, callback

from .const import DENY, DOMAIN
from .listeners import listeners
from .model import PinRequired, Unauthorized
from .rights import registry

if TYPE_CHECKING:
    from .who import Who

__all__ = [
    "PinRequired",
    "Unauthorized",
    "async_check",
    "async_person_for",
    "async_register_functions",
    "async_require",
    "async_subscribe",
    "available",
    "person",
    "persons",
    "room_person",
    "rooms",
]


def _who(hass: HomeAssistant) -> Who | None:
    return hass.data.get(DOMAIN)


def available(hass: HomeAssistant) -> bool:
    """Whether Who is set up."""
    return _who(hass) is not None


@callback
def async_register_functions(hass: HomeAssistant, domain: str, functions: list[dict[str, Any]]) -> Callable[[], None]:
    """Announce the functions of a building block. Keys become `<domain>.<key>`.

    Each function: `key`, `name` (text or {"de": …, "en": …}), `default` (allow, pin, deny) and `admin`
    (True: without Who only HA admins may use it). Returns a callable that takes them back, for unloading.
    """
    return registry(hass).register(domain, functions)


async def async_person_for(hass: HomeAssistant, user_id: str | None, refresh_token_id: str | None = None) -> str | None:
    """The person that counts: the active one of the device, else the person of the HA user, else None."""
    who = _who(hass)
    return who.active_person(user_id, refresh_token_id) if who else None


async def async_check(
    hass: HomeAssistant, user_id: str | None, refresh_token_id: str | None, function: str, consume: bool = True
) -> dict[str, Any]:
    """Check a function: {"result": "allow" | "pin" | "deny", "person": id or None, "reason": …}.

    With an unlock for one action, an allowed check uses it up unless `consume` is False.
    Without Who everything is allowed; the building block applies its own rule.
    """
    who = _who(hass)
    if who is None:
        return {"result": "allow", "person": None, "reason": "no_who"}
    try:
        user = await who.async_user(user_id)
    except Unauthorized as err:
        return {"result": DENY, "person": None, "reason": str(err)}
    return who.check(user, refresh_token_id, function, consume)


async def async_require(
    hass: HomeAssistant, user_id: str | None, refresh_token_id: str | None, function: str
) -> str | None:
    """Like async_check, but raise PinRequired or Unauthorized. Returns the person."""
    who = _who(hass)
    if who is None:
        return None
    return who.require(await who.async_user(user_id), refresh_token_id, function)


def room_person(hass: HomeAssistant, area_id: str) -> str | None:
    """The person assigned to a room (an HA area), or None."""
    who = _who(hass)
    return who.room_person(area_id) if who else None


def rooms(hass: HomeAssistant) -> list[dict[str, Any]]:
    """All rooms of Who with their person: [{area, name, person}]. Empty without Who."""
    who = _who(hass)
    return [{"area": r["area"], "name": r["name"], "person": r["person"]} for r in who.room_list()] if who else []


def persons(hass: HomeAssistant) -> list[dict[str, Any]]:
    """All persons: [{id, name, picture, ha_person, users}]."""
    who = _who(hass)
    return who.person_list() if who else []


def person(hass: HomeAssistant, person_id: str | None) -> dict[str, Any] | None:
    """One person, or None."""
    who = _who(hass)
    if who is None or person_id not in who.persons:
        return None
    return who.person_info(person_id)


@callback
def async_subscribe(hass: HomeAssistant, listener: Callable[[], None]) -> Callable[[], None]:
    """Call `listener` whenever persons, rooms, devices or rights change, and when Who is loaded or unloaded.

    Works before Who is set up and lasts through a reload. Returns the unsubscribe callable.
    """
    return listeners(hass).add(listener)
