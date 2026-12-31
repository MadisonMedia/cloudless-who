"""Devices: finding them again, switching with PIN, unlocks and the return to the main person."""

from __future__ import annotations

import asyncio
from datetime import timedelta
import json

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.cloudless_who.model import Locked, WrongPin

from .conftest import pid_of

CLIENT = "c_0123456789ab"


async def _token(hass: HomeAssistant, user) -> str:
    """A second login of the same user, as after logging in again."""
    refresh = await hass.auth.async_create_refresh_token(user, "https://example.com/")
    return hass.auth.async_create_access_token(refresh)


async def _ws(hass_ws_client, hass, token=None):
    client = await hass_ws_client(hass, token) if token else await hass_ws_client(hass)
    return client


async def _cmd(client, kind: str, **data):
    await client.send_json_auto_id({"type": f"cloudless_who/{kind}", **data})
    return await client.receive_json()


async def test_hello_creates_and_finds_device(hass: HomeAssistant, setup_who, hass_ws_client, hass_admin_user) -> None:
    who = await setup_who()
    matt = pid_of(who, "Matt")
    client = await _ws(hass_ws_client, hass)
    msg = await _cmd(client, "hello", client_id=CLIENT, name="Chrome auf Android")
    assert msg["success"]
    snapshot = msg["result"]
    assert snapshot["device"]["name"] == "Chrome auf Android"
    assert snapshot["device"]["overlay"] == "top_right"
    assert snapshot["active"]["id"] == matt
    assert snapshot["is_admin"] is True
    assert snapshot["can_manage"] == "allow"
    assert {p["name"] for p in snapshot["persons"]} == {"Matt", "Regina"}
    (device,) = who.devices.values()
    assert device["default"] == matt
    assert len(device["tokens"]) == 1

    # The same login finds the same device.
    msg = await _cmd(client, "hello", client_id=CLIENT, name="other")
    assert msg["result"]["device"]["id"] == device["id"]
    assert len(who.devices) == 1

    # A new login of the same user finds the device through the ID in the browser.
    other = await _ws(hass_ws_client, hass, await _token(hass, hass_admin_user))
    msg = await _cmd(other, "hello", client_id=CLIENT, name="x")
    assert msg["result"]["device"]["id"] == device["id"]
    assert len(device["tokens"]) == 2


async def test_client_id_of_other_user_is_not_enough(
    hass: HomeAssistant, setup_who, hass_ws_client, hass_read_only_access_token
) -> None:
    who = await setup_who()
    admin = await _ws(hass_ws_client, hass)
    await _cmd(admin, "hello", client_id=CLIENT, name="Tablet")
    regina = await _ws(hass_ws_client, hass, hass_read_only_access_token)
    msg = await _cmd(regina, "hello", client_id=CLIENT, name="Handy")
    assert msg["result"]["device"]["name"] == "Handy"
    assert msg["result"]["is_admin"] is False
    assert msg["result"]["can_manage"] == "deny"
    assert msg["result"]["active"]["name"] == "Regina"
    assert len(who.devices) == 2


async def test_revoked_login_is_removed(hass: HomeAssistant, setup_who, hass_ws_client, hass_admin_user) -> None:
    who = await setup_who()
    token = await _token(hass, hass_admin_user)
    client = await _ws(hass_ws_client, hass, token)
    await _cmd(client, "hello", client_id=CLIENT, name="Tablet")
    (device,) = who.devices.values()
    await client.close()
    refresh = hass.auth.async_validate_access_token(token)
    hass.auth.async_remove_refresh_token(refresh)
    await hass.async_block_till_done()
    assert device["tokens"] == []
    assert device["id"] in who.devices


async def _matt_with_tablet(hass, setup_who, hass_ws_client):
    who = await setup_who()
    client = await _ws(hass_ws_client, hass)
    await _cmd(client, "hello", client_id=CLIENT, name="Tablet")
    (device,) = who.devices.values()
    return who, client, device


async def test_switch_with_pin_on_login(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    assert (await _cmd(client, "admin_set_pin", person=regina, pin="2468"))["success"]
    who.persons[regina]["pin_mode"] = "login"

    events = []
    hass.bus.async_listen("cloudless_who_person_switched", events.append)

    msg = await _cmd(client, "switch", person=regina)
    assert msg["error"]["code"] == "cloudless_who_pin_required"
    assert json.loads(msg["error"]["message"]) == {"person": regina}

    msg = await _cmd(client, "switch", person=regina, pin="1111")
    assert msg["error"]["code"] == "cloudless_who_wrong_pin"

    msg = await _cmd(client, "switch", person=regina, pin="2468")
    assert msg["success"]
    assert device["active"] == regina
    await hass.async_block_till_done()
    assert events[0].data["to"] == regina
    assert events[0].data["reason"] == "manual"
    kinds = [e["kind"] for e in who.log.newest_first()]
    assert "pin_wrong" in kinds
    assert "switch" in kinds


async def test_lock_after_five_wrong_pins(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, _device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    await _cmd(client, "admin_set_pin", person=regina, pin="2468")
    for _ in range(4):
        assert (await _cmd(client, "switch", person=regina, pin="0000"))["error"]["code"] == "cloudless_who_wrong_pin"
    msg = await _cmd(client, "switch", person=regina, pin="0000")
    assert msg["error"]["code"] == "cloudless_who_locked"
    assert "until" in json.loads(msg["error"]["message"])
    # While locked, even the right PIN does not help.
    msg = await _cmd(client, "switch", person=regina, pin="2468")
    assert msg["error"]["code"] == "cloudless_who_locked"
    # An admin setting the PIN lifts the lock.
    await _cmd(client, "admin_set_pin", person=regina, pin="2468")
    assert (await _cmd(client, "switch", person=regina, pin="2468"))["success"]


async def test_not_selectable(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    matt, regina = pid_of(who, "Matt"), pid_of(who, "Regina")
    msg = await _cmd(client, "device_update", device=device["id"], fields={"persons": [matt]})
    assert msg["success"]
    msg = await _cmd(client, "switch", person=regina)
    assert msg["error"]["code"] == "cloudless_who_not_selectable"
    msg = await _cmd(client, "hello", client_id=CLIENT)
    assert [p["name"] for p in msg["result"]["persons"]] == ["Matt"]


async def test_unlock_for_functions(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, _device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    who.functions.register("cloudless_mixtape", [{"key": "rate", "name": "Rate"}, {"key": "listen", "name": "Listen"}])
    who.persons[regina]["pin_mode"] = "functions"
    who.data["rights"][regina] = {"cloudless_mixtape.rate": "pin"}
    await _cmd(client, "admin_set_pin", person=regina, pin="2468")
    assert (await _cmd(client, "switch", person=regina))["success"]

    functions = ["cloudless_mixtape.rate", "cloudless_mixtape.listen", "cloudless_other.x"]
    msg = await _cmd(client, "check", functions=functions)
    assert msg["result"] == {
        "cloudless_mixtape.rate": "pin",
        "cloudless_mixtape.listen": "allow",
        "cloudless_other.x": "deny",
    }

    msg = await _cmd(client, "unlock", pin="2468")
    assert msg["result"]["mode"] == "minutes"
    msg = await _cmd(client, "check", functions=["cloudless_mixtape.rate"])
    assert msg["result"] == {"cloudless_mixtape.rate": "allow"}
    msg = await _cmd(client, "hello", client_id=CLIENT)
    assert msg["result"]["active"]["unlocked"] is True

    # Locking ends the unlock; so does a switch of person.
    await _cmd(client, "lock")
    assert (await _cmd(client, "check", functions=["cloudless_mixtape.rate"]))["result"][
        "cloudless_mixtape.rate"
    ] == "pin"
    await _cmd(client, "unlock", pin="2468")
    await _cmd(client, "switch", person=pid_of(who, "Matt"))
    await _cmd(client, "switch", person=regina)
    assert (await _cmd(client, "check", functions=["cloudless_mixtape.rate"]))["result"][
        "cloudless_mixtape.rate"
    ] == "pin"


async def test_unlock_for_one_action(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    who.functions.register("cloudless_mixtape", [{"key": "rate", "name": "Rate", "default": "pin"}])
    who.persons[regina]["pin_mode"] = "functions"
    device["pin_valid"] = {"mode": "action"}
    await _cmd(client, "admin_set_pin", person=regina, pin="2468")
    await _cmd(client, "switch", person=regina)
    await _cmd(client, "unlock", pin="2468")
    token = device["tokens"][0]
    user = await hass.auth.async_get_user(device["user"])
    # Checking in advance uses up nothing; the first real check does.
    assert who.check(user, token, "cloudless_mixtape.rate", consume=False)["result"] == "allow"
    assert who.check(user, token, "cloudless_mixtape.rate")["result"] == "allow"
    assert who.check(user, token, "cloudless_mixtape.rate")["result"] == "pin"


async def test_return_to_main_person(hass: HomeAssistant, setup_who, hass_ws_client, freezer) -> None:
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    matt, regina = pid_of(who, "Matt"), pid_of(who, "Regina")
    await _cmd(client, "device_update", device=device["id"], fields={"main": matt, "return_after": 10})
    await _cmd(client, "switch", person=regina)
    await _cmd(client, "activity")
    events = []
    hass.bus.async_listen("cloudless_who_person_switched", events.append)

    freezer.tick(timedelta(minutes=5))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert device["active"] == regina

    freezer.tick(timedelta(minutes=6))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert device["active"] == matt
    assert events[-1].data["reason"] == "return"
    assert next(who.log.newest_first())["kind"] == "return"


async def test_return_also_on_hello(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    matt, regina = pid_of(who, "Matt"), pid_of(who, "Regina")
    await _cmd(client, "device_update", device=device["id"], fields={"main": matt, "return_after": 10})
    await _cmd(client, "switch", person=regina)
    device["last_activity"] = (dt_util.utcnow() - timedelta(hours=1)).isoformat()
    msg = await _cmd(client, "hello", client_id=CLIENT)
    assert msg["result"]["active"]["id"] == matt


async def test_cleanup_of_old_devices(hass: HomeAssistant, setup_who, hass_ws_client, freezer) -> None:
    who, _client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    device["last_seen"] = (dt_util.utcnow() - timedelta(days=200)).isoformat()
    freezer.tick(timedelta(days=1, minutes=1))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert who.devices == {}


async def test_own_pin(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, _device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    matt = pid_of(who, "Matt")
    assert (await _cmd(client, "check_pin", pin="1357"))["error"]["message"] == "no_pin"
    # The first one needs nothing, and from then on it is asked when switching to the person.
    assert (await _cmd(client, "set_pin", new="1357"))["success"]
    assert who.persons[matt]["pin"]
    assert who.persons[matt]["pin_mode"] == "login"
    assert (await _cmd(client, "check_pin", pin="0000"))["error"]["code"] == "cloudless_who_wrong_pin"
    assert (await _cmd(client, "check_pin", pin="1357"))["success"]
    assert (await _cmd(client, "hello", client_id=CLIENT))["result"]["active"]["unlocked"] is False
    msg = await _cmd(client, "set_pin", new="2468")
    assert msg["error"]["code"] == "cloudless_who_pin_required"
    msg = await _cmd(client, "set_pin", old="0000", new="2468")
    assert msg["error"]["code"] == "cloudless_who_wrong_pin"
    assert (await _cmd(client, "set_pin", old="1357", new="2468"))["success"]
    msg = await _cmd(client, "set_pin", old="2468", new="12")
    assert not msg["success"]


async def test_own_pin_keeps_the_mode_an_admin_chose(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, _device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    matt = who.persons[pid_of(who, "Matt")]
    matt["pin_mode"] = "functions"
    assert (await _cmd(client, "set_pin", new="1357"))["success"]
    assert matt["pin_mode"] == "functions"
    # An admin resets the PIN without the old one, and removes it.
    assert (await _cmd(client, "admin_set_pin", person=matt["id"], pin="2468"))["success"]
    assert (await _cmd(client, "check_pin", pin="2468"))["success"]
    assert (await _cmd(client, "admin_set_pin", person=matt["id"], pin=None))["success"]
    assert matt["pin"] is None


async def test_subscribe_sends_changes(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, _device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    await client.send_json_auto_id({"type": "cloudless_who/subscribe"})
    assert (await client.receive_json())["success"]
    first = await client.receive_json()
    assert first["event"]["active"]["name"] == "Matt"
    await client.send_json_auto_id({"type": "cloudless_who/switch", "person": regina})
    messages = [await client.receive_json(), await client.receive_json()]
    event = next(m for m in messages if m["type"] == "event")
    assert event["event"]["active"]["name"] == "Regina"


async def test_parallel_guesses_do_not_pass_the_lock(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    await _cmd(client, "admin_set_pin", person=regina, pin="2468")
    user = await hass.auth.async_get_user(device["user"])
    guesses = [who.async_switch(user, device["tokens"][0], regina, f"{n:04}") for n in range(20)]
    results = await asyncio.gather(*guesses, return_exceptions=True)
    assert [type(r) for r in results] == [WrongPin] * 4 + [Locked] * 16
    assert [e["kind"] for e in who.log.newest_first()].count("pin_wrong") == 5


async def test_expired_unlock_is_reported(hass: HomeAssistant, setup_who, hass_ws_client, freezer) -> None:
    who, client, _device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    await _cmd(client, "admin_set_pin", person=pid_of(who, "Matt"), pin="2468")
    await _cmd(client, "unlock", pin="2468")
    calls = []
    who.listen(lambda: calls.append(1))
    freezer.tick(timedelta(minutes=2))
    async_fire_time_changed(hass)
    assert not calls
    freezer.tick(timedelta(minutes=4))
    async_fire_time_changed(hass)
    assert len(calls) == 1


async def test_subscription_lasts_through_a_reload(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, _device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    await _cmd(client, "subscribe")
    assert (await client.receive_json())["event"]["active"]["name"] == "Matt"
    assert await hass.config_entries.async_reload(who.entry.entry_id)
    await hass.async_block_till_done()
    assert (await client.receive_json())["event"] is None
    assert (await client.receive_json())["event"]["active"]["name"] == "Matt"
    await client.send_json_auto_id({"type": "cloudless_who/switch", "person": regina})
    messages = [await client.receive_json(), await client.receive_json()]
    event = next(m for m in messages if m["type"] == "event")
    assert event["event"]["active"]["name"] == "Regina"


async def test_limited_device_never_falls_back_to_others(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    """A tablet logged in as Matt but limited to Regina does not act as Matt."""
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    regina = pid_of(who, "Regina")
    assert (await _cmd(client, "device_update", device=device["id"], fields={"persons": [regina]}))["success"]
    assert device["active"] == regina
    assert (await _cmd(client, "config"))["error"]["code"] == "cloudless_who_unauthorized"

    # Regina needs her PIN to switch: nobody is active until she enters it, and nothing is allowed.
    who.persons[regina].update(pin={"hash": "", "salt": "", "iter": 1}, pin_mode="login")
    device["active"] = None
    who._repair_references()
    snapshot = (await _cmd(client, "hello", client_id=CLIENT))["result"]
    assert snapshot["active"] is None
    assert snapshot["can_manage"] == "deny"
    msg = await _cmd(client, "check", functions=["cloudless_who.room"])
    assert msg["result"] == {"cloudless_who.room": "deny"}


async def test_connected_device_is_kept(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who, client, device = await _matt_with_tablet(hass, setup_who, hass_ws_client)
    await _cmd(client, "subscribe")
    old = (dt_util.utcnow() - timedelta(days=200)).isoformat()
    device["last_seen"] = old
    who._cleanup_devices()
    assert device["id"] in who.devices
    await client.close()
    await hass.async_block_till_done()
    device["last_seen"] = old
    who._cleanup_devices()
    assert who.devices == {}
