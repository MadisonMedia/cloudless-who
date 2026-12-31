"""Rooms: a select per room, the action and the right to assign rooms."""

from __future__ import annotations

from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
import pytest

from custom_components.cloudless_who import api

from .conftest import pid_of
from .test_devices import _cmd


async def _with_kitchen(hass: HomeAssistant, setup_who, hass_ws_client):
    who = await setup_who()
    admin = await hass_ws_client(hass)
    config = (await _cmd(admin, "config"))["result"]
    kitchen = ar.async_get(hass).async_get_area_by_name("Küche").id
    payload = {
        "persons": [
            {k: p[k] for k in ("id", "name", "ha_person", "users", "admin", "pin_mode", "picture")}
            for p in config["persons"]
        ],
        "rights": {},
        "rooms": [kitchen],
        "settings": config["settings"],
    }
    assert (await _cmd(admin, "save", **payload))["success"]
    await hass.async_block_till_done()
    return who, admin, kitchen, payload


async def test_room_select_and_action(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, admin, kitchen, payload = await _with_kitchen(hass, setup_who, hass_ws_client)
    entity_id = f"select.{kitchen}_person"
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "Niemand"
    assert state.attributes["options"] == ["Niemand", "Matt", "Regina"]

    events = []
    hass.bus.async_listen("cloudless_who_room_changed", events.append)
    await hass.services.async_call(
        "select", "select_option", {"entity_id": entity_id, "option": "Regina"}, blocking=True
    )
    assert hass.states.get(entity_id).state == "Regina"
    assert who.room_person(kitchen) == pid_of(who, "Regina")
    await hass.async_block_till_done()
    assert events[0].data == {"area": kitchen, "from": None, "to": pid_of(who, "Regina"), "source": "manual"}

    await hass.services.async_call(
        "cloudless_who", "set_room_person", {"area": kitchen, "person": "matt"}, blocking=True
    )
    assert hass.states.get(entity_id).state == "Matt"
    await hass.services.async_call(
        "cloudless_who", "set_room_person", {"area": kitchen, "person": "none"}, blocking=True
    )
    assert who.room_person(kitchen) is None

    with pytest.raises(HomeAssistantError):
        await hass.services.async_call(
            "cloudless_who", "set_room_person", {"area": "bad_area", "person": "none"}, blocking=True
        )

    msg = await _cmd(admin, "rooms")
    assert msg["result"] == [{"area": kitchen, "name": "Küche", "person": None}]

    # Turning the room off removes its select.
    payload["rooms"] = []
    assert (await _cmd(admin, "save", **payload))["success"]
    await hass.async_block_till_done()
    assert hass.states.get(entity_id) is None


async def test_room_right(hass: HomeAssistant, setup_who, hass_ws_client, hass_read_only_user) -> None:
    who, admin, kitchen, payload = await _with_kitchen(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    payload["rights"] = {regina: {"cloudless_who.room": "deny"}}
    assert (await _cmd(admin, "save", **payload))["success"]

    context = Context(user_id=hass_read_only_user.id)
    with pytest.raises(HomeAssistantError):
        await hass.services.async_call(
            "select",
            "select_option",
            {"entity_id": f"select.{kitchen}_person", "option": "Regina"},
            blocking=True,
            context=context,
        )
    assert who.room_person(kitchen) is None
    # Automations have no user and may always assign rooms.
    await hass.services.async_call(
        "cloudless_who", "set_room_person", {"area": kitchen, "person": regina}, blocking=True
    )
    assert who.room_person(kitchen) == regina

    # The websocket command checks the right too.
    msg = await _cmd(admin, "set_room", area=kitchen, person=None)
    assert msg["success"]


async def test_snapshot_carries_rooms(
    hass: HomeAssistant, setup_who, hass_ws_client, hass_read_only_access_token
) -> None:
    """Room cards see every person and get room changes through subscribe, even without a device."""
    who, _admin, kitchen, _payload = await _with_kitchen(hass, setup_who, hass_ws_client)
    regina = await hass_ws_client(hass, hass_read_only_access_token)
    await regina.send_json_auto_id({"type": "cloudless_who/subscribe"})
    assert (await regina.receive_json())["success"]
    first = (await regina.receive_json())["event"]
    assert first["device"] is None
    assert first["persons"] == []
    assert [p["name"] for p in first["room_persons"]] == ["Matt", "Regina"]
    assert first["rooms"] == [{"area": kitchen, "name": "Küche", "person": None}]

    await hass.services.async_call(
        "cloudless_who", "set_room_person", {"area": kitchen, "person": "Matt"}, blocking=True
    )
    event = (await regina.receive_json())["event"]
    assert event["rooms"][0]["person"] == pid_of(who, "Matt")


async def test_removed_area(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    """A removed area is no room any more, and the page can still save."""
    who, admin, kitchen, payload = await _with_kitchen(hass, setup_who, hass_ws_client)
    assert api.rooms(hass) == [{"area": kitchen, "name": "Küche", "person": None}]
    areas = ar.async_get(hass)
    areas.async_update(kitchen, name="Wohnküche")
    await hass.async_block_till_done()
    assert api.rooms(hass)[0]["name"] == "Wohnküche"
    assert hass.states.get(f"select.{kitchen}_person").name.endswith("Person Wohnküche")
    who = hass.data["cloudless_who"]
    areas.async_delete(kitchen)
    await hass.async_block_till_done()
    assert who.rooms == {}
    assert hass.states.get(f"select.{kitchen}_person") is None
    config = (await _cmd(admin, "config"))["result"]
    payload["rooms"] = [r["area"] for r in config["rooms"]]
    assert (await _cmd(admin, "save", **payload))["success"]


async def test_area_removed_while_unloaded(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, _admin, kitchen, _payload = await _with_kitchen(hass, setup_who, hass_ws_client)
    entry_id = who.entry.entry_id
    assert await hass.config_entries.async_unload(entry_id)
    ar.async_get(hass).async_delete(kitchen)
    assert await hass.config_entries.async_setup(entry_id)
    await hass.async_block_till_done()
    assert api.rooms(hass) == []
    assert er.async_entries_for_config_entry(er.async_get(hass), entry_id) == []


async def test_new_name_of_ha_person(hass: HomeAssistant, setup_who, hass_ws_client, hass_read_only_user) -> None:
    _who, _admin, kitchen, _payload = await _with_kitchen(hass, setup_who, hass_ws_client)
    hass.states.async_set("person.regina", "home", {"friendly_name": "Gina", "user_id": hass_read_only_user.id})
    await hass.async_block_till_done()
    assert hass.states.get(f"select.{kitchen}_person").attributes["options"] == ["Niemand", "Gina", "Matt"]
