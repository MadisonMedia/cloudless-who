"""Admin commands of the Who page: config, save, devices, log and export."""

from __future__ import annotations

from homeassistant.core import HomeAssistant

from .conftest import pid_of
from .test_devices import CLIENT, _cmd, _token


def _payload(config: dict) -> dict:
    return {
        "persons": [
            {k: p[k] for k in ("id", "name", "ha_person", "users", "admin", "pin_mode", "picture")}
            for p in config["persons"]
        ],
        "rights": config["rights"],
        "rooms": [r["area"] for r in config["rooms"]],
        "settings": config["settings"],
    }


async def test_config_only_for_admins(
    hass: HomeAssistant, setup_who, hass_ws_client, hass_read_only_access_token
) -> None:
    await setup_who()
    regina = await hass_ws_client(hass, hass_read_only_access_token)
    msg = await _cmd(regina, "config")
    assert msg["error"]["code"] == "cloudless_who_unauthorized"

    admin = await hass_ws_client(hass)
    msg = await _cmd(admin, "config")
    assert msg["success"]
    config = msg["result"]
    assert {f["key"] for f in config["functions"]} >= {"cloudless_who.room", "cloudless_who.manage"}
    assert {a["name"] for a in config["areas"]} == {"Küche", "Bad"}
    assert {p["name"] for p in config["ha_persons"]} == {"Matt", "Regina", "Gast"}
    assert all("pin" not in p for p in config["persons"])
    assert all(not p["has_pin"] for p in config["persons"])


async def test_admin_with_other_person_active_may_not_manage(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who = await setup_who()
    admin = await hass_ws_client(hass)
    await _cmd(admin, "hello", client_id=CLIENT)
    await _cmd(admin, "switch", person=pid_of(who, "Regina"))
    msg = await _cmd(admin, "config")
    assert msg["error"]["code"] == "cloudless_who_unauthorized"
    await _cmd(admin, "switch", person=pid_of(who, "Matt"))
    assert (await _cmd(admin, "config"))["success"]


async def test_save(hass: HomeAssistant, setup_who, hass_ws_client, hass_admin_user) -> None:
    who = await setup_who()
    admin = await hass_ws_client(hass)
    await _cmd(admin, "hello", client_id=CLIENT)
    config = (await _cmd(admin, "config"))["result"]
    matt, regina = pid_of(who, "Matt"), pid_of(who, "Regina")
    await _cmd(admin, "admin_set_pin", person=regina, pin="2468")
    kitchen = next(a["area_id"] for a in config["areas"] if a["name"] == "Küche")

    payload = _payload(config)
    payload["persons"].append(
        {
            "id": "p_0000abcd",
            "name": "Gast",
            "ha_person": None,
            "users": [],
            "admin": False,
            "pin_mode": "none",
            "picture": None,
        }
    )
    payload["rights"] = {regina: {"cloudless_who.room": "pin"}, "p_99999999": {"x.y": "deny"}}
    payload["rooms"] = [kitchen]
    payload["settings"] = {**payload["settings"], "elevate": True}
    msg = await _cmd(admin, "save", **payload)
    assert msg["success"], msg
    assert len(who.persons) == 3
    # Rights of unknown persons are dropped; the PIN stays.
    assert who.data["rights"] == {regina: {"cloudless_who.room": "pin"}}
    assert who.persons[regina]["pin"]
    assert list(who.rooms) == [kitchen]
    assert who.settings["elevate"] is True
    assert [r["name"] for r in msg["result"]["rooms"]] == ["Küche"]

    # Removing a person repairs the devices.
    (device,) = who.devices.values()
    await _cmd(admin, "switch", person="p_0000abcd")
    # The tablet now shows Gast, who may not manage; Matt saves from another login.
    assert (await _cmd(admin, "config"))["error"]["code"] == "cloudless_who_unauthorized"
    other = await hass_ws_client(hass, await _token(hass, hass_admin_user))
    payload["persons"] = [p for p in payload["persons"] if p["id"] != "p_0000abcd"]
    assert (await _cmd(other, "save", **payload))["success"]
    assert device["active"] == matt


async def test_save_rejects(hass: HomeAssistant, setup_who, hass_ws_client, hass_read_only_user) -> None:
    await setup_who()
    admin = await hass_ws_client(hass)
    config = (await _cmd(admin, "config"))["result"]

    payload = _payload(config)
    payload["persons"][0]["users"] = [hass_read_only_user.id]
    payload["persons"][1]["users"] = [hass_read_only_user.id]
    msg = await _cmd(admin, "save", **payload)
    assert msg["error"] == {"code": "cloudless_who_invalid", "message": "user_twice"}

    payload = _payload(config)
    for person in payload["persons"]:
        person["admin"] = False
    msg = await _cmd(admin, "save", **payload)
    assert msg["error"]["message"] == "no_admin"

    payload = _payload(config)
    payload["rooms"] = ["nowhere"]
    msg = await _cmd(admin, "save", **payload)
    assert msg["error"]["message"] == "unknown_room"

    payload = _payload(config)
    payload["persons"][0]["id"] = "matt"
    msg = await _cmd(admin, "save", **payload)
    assert msg["error"]["code"] == "invalid_format"


async def test_devices_log_export(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who = await setup_who()
    admin = await hass_ws_client(hass)
    await _cmd(admin, "hello", client_id=CLIENT, name="Tablet")
    await _cmd(admin, "switch", person=pid_of(who, "Regina"))
    await _cmd(admin, "switch", person=pid_of(who, "Matt"))

    devices = (await _cmd(admin, "devices"))["result"]
    assert devices[0]["name"] == "Tablet"
    assert devices[0]["logins"] == 1
    assert "tokens" not in devices[0]
    assert devices[0]["user_name"]

    did = devices[0]["id"]
    msg = await _cmd(admin, "device_update", device=did, fields={"name": "Küchen-Tablet", "overlay": "off"})
    assert msg["result"][0]["name"] == "Küchen-Tablet"
    assert (await _cmd(admin, "hello", client_id=CLIENT))["result"]["device"]["overlay"] == "off"

    log = (await _cmd(admin, "log", limit=2))["result"]["entries"]
    assert [e["kind"] for e in log] == ["device", "switch"]
    older = (await _cmd(admin, "log", limit=10, before=log[-1]["n"]))["result"]["entries"]
    assert older[0]["n"] < log[-1]["n"]

    export = (await _cmd(admin, "export"))["result"]
    assert export["domain"] == "cloudless_who"
    text = str(export)
    assert "tokens" not in text
    assert "'hash'" not in text

    msg = await _cmd(admin, "device_delete", device=did)
    assert msg["result"] == []
    assert who.devices == {}


async def test_save_from_an_outdated_page(hass: HomeAssistant, setup_who, hass_ws_client) -> None:
    who = await setup_who()
    admin = await hass_ws_client(hass)
    config = (await _cmd(admin, "config"))["result"]
    payload = {**_payload(config), "revision": config["revision"]}
    payload["settings"] = {**payload["settings"], "elevate": True}
    # A PIN is no change to what the page saves.
    await _cmd(admin, "admin_set_pin", person=pid_of(who, "Matt"), pin="1357")
    msg = await _cmd(admin, "save", **payload)
    assert msg["success"]
    assert msg["result"]["revision"] != config["revision"]
    msg = await _cmd(admin, "save", **payload)
    assert msg["error"] == {"code": "cloudless_who_invalid", "message": "outdated"}
