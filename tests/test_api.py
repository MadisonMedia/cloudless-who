"""The Python interface for the other building blocks."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
import pytest

from custom_components.cloudless_who import api

from .conftest import pid_of
from .test_devices import CLIENT, _cmd


async def test_without_who(hass: HomeAssistant) -> None:
    assert not api.available(hass)
    assert await api.async_person_for(hass, "user") is None
    assert (await api.async_check(hass, "user", None, "x.y"))["result"] == "allow"
    assert await api.async_require(hass, "user", None, "x.y") is None
    assert api.persons(hass) == []
    assert api.room_person(hass, "kitchen") is None
    assert api.rooms(hass) == []
    api.async_subscribe(hass, lambda: None)()
    # Functions can be announced before Who is set up.
    api.async_register_functions(hass, "cloudless_mixtape", [{"key": "rate", "name": "Rate"}])


async def test_with_who(hass: HomeAssistant, setup_who, hass_ws_client, hass_admin_user, hass_read_only_user) -> None:
    unregister = api.async_register_functions(
        hass,
        "cloudless_mixtape",
        [
            {"key": "rate", "name": {"de": "Bewerten", "en": "Rate"}, "default": "pin"},
            {"key": "settings", "name": "Settings", "admin": True},
        ],
    )
    who = await setup_who()
    assert api.available(hass)
    matt, regina = pid_of(who, "Matt"), pid_of(who, "Regina")
    assert {p["name"] for p in api.persons(hass)} == {"Matt", "Regina"}
    assert api.person(hass, matt)["picture"] == "/m.jpg"
    assert api.person(hass, "p_00000000") is None

    # Without a device the person of the HA user counts.
    assert await api.async_person_for(hass, hass_read_only_user.id) == regina
    assert await api.async_person_for(hass, None) is None

    calls = []
    unsub = api.async_subscribe(hass, lambda: calls.append(1))

    client = await hass_ws_client(hass)
    snapshot = (await _cmd(client, "hello", client_id=CLIENT))["result"]
    token = who.devices[snapshot["device"]["id"]]["tokens"][0]
    who.persons[regina]["pin_mode"] = "functions"
    await _cmd(client, "admin_set_pin", person=regina, pin="2468")
    await _cmd(client, "switch", person=regina)
    assert calls
    assert await api.async_person_for(hass, hass_admin_user.id, token) == regina

    result = await api.async_check(hass, hass_admin_user.id, token, "cloudless_mixtape.rate")
    assert result == {"result": "pin", "person": regina, "reason": "pin"}
    with pytest.raises(api.PinRequired):
        await api.async_require(hass, hass_admin_user.id, token, "cloudless_mixtape.rate")
    await _cmd(client, "unlock", pin="2468")
    assert await api.async_require(hass, hass_admin_user.id, token, "cloudless_mixtape.rate") == regina

    # Regina's own login is not an admin: admin functions are closed to her.
    with pytest.raises(api.Unauthorized):
        await api.async_require(hass, hass_read_only_user.id, None, "cloudless_mixtape.settings")

    unsub()
    unregister()
    assert who.functions.get("cloudless_mixtape.rate") is None


async def test_subscribe_lasts(hass: HomeAssistant, setup_who) -> None:
    """A subscription made before Who is set up reports loading, unloading and reloading."""
    seen = []
    unsub = api.async_subscribe(hass, lambda: seen.append(api.available(hass)))
    who = await setup_who()
    entry_id = who.entry.entry_id
    assert seen[-1] is True
    assert await hass.config_entries.async_unload(entry_id)
    assert seen[-1] is False
    assert await hass.config_entries.async_setup(entry_id)
    await hass.async_block_till_done()
    assert seen[-1] is True
    seen.clear()
    unsub()
    assert await hass.config_entries.async_reload(entry_id)
    assert seen == []


async def test_unknown_user_is_no_automation(hass: HomeAssistant, setup_who) -> None:
    await setup_who()
    result = await api.async_check(hass, "deleted", None, "cloudless_who.manage")
    assert result == {"result": "deny", "person": None, "reason": "unknown_user"}
    with pytest.raises(api.Unauthorized):
        await api.async_require(hass, "deleted", None, "cloudless_who.manage")
