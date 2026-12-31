"""Websocket API for the overlay, the card and the Who page.

Errors carry the code `cloudless_who_<code>` (for example cloudless_who_pin_required); the message is JSON with
the details, such as `until` for a lock or `person` for a PIN.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from functools import wraps
import json
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
import voluptuous as vol

from .const import DENY, DOMAIN, FUNC_MANAGE, PIN
from .hub import LOG_SCHEMA, log_page
from .listeners import listeners
from .log import Names, describer, labels
from .model import (
    CLIENT_ID,
    DEVICE_ID,
    DEVICE_SCHEMA,
    PERSON_ID,
    SAVE_SCHEMA,
    PinRequired,
    Unauthorized,
    WhoError,
    own_picture,
    pin_text,
)
from .who import Who

type Connection = websocket_api.ActiveConnection
type Handler = Callable[[HomeAssistant, Connection, dict[str, Any], Who], Awaitable[None] | None]


def send_who_error(connection: Connection, msg_id: int, err: WhoError) -> None:
    """Send a Who error in the form the Who frontend understands. Other building blocks may use it too."""
    connection.send_error(msg_id, f"{DOMAIN}_{err.code}", json.dumps(err.data) if err.data else str(err))


@callback
def async_register_websocket_commands(hass: HomeAssistant) -> None:
    for command in (
        ws_hello,
        ws_subscribe,
        ws_switch,
        ws_unlock,
        ws_lock,
        ws_activity,
        ws_check,
        ws_check_pin,
        ws_set_pin,
        ws_set_picture,
        ws_rooms,
        ws_set_room,
        ws_config,
        ws_save,
        ws_admin_set_pin,
        ws_devices,
        ws_device_update,
        ws_device_delete,
        ws_log,
        ws_export,
    ):
        websocket_api.async_register_command(hass, command)


def _handler(admin: bool = False) -> Callable[[Handler], Callable]:
    """Find Who, check admin rights and turn Who's errors into websocket errors."""

    def wrap(func: Handler) -> Callable:
        @wraps(func)
        async def run(hass: HomeAssistant, connection: Connection, msg: dict[str, Any]) -> None:
            who: Who | None = hass.data.get(DOMAIN)
            if who is None:
                connection.send_error(msg["id"], f"{DOMAIN}_not_loaded", "Cloudless Who is not set up")
                return
            try:
                if admin:
                    if not connection.user.is_admin:
                        raise Unauthorized("admin_only")
                    checked = who.check(connection.user, connection.refresh_token_id, FUNC_MANAGE, consume=False)
                    if checked["result"] == PIN:
                        raise PinRequired(checked["person"])
                    if checked["result"] == DENY:
                        raise Unauthorized(checked["reason"])
                result = func(hass, connection, msg, who)
                if result is not None:
                    await result
            except WhoError as err:
                send_who_error(connection, msg["id"], err)

        return websocket_api.async_response(run)

    return wrap


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/hello",
        vol.Optional("client_id"): vol.Any(None, vol.Match(CLIENT_ID)),
        vol.Optional("name"): vol.Any(None, vol.All(str, vol.Length(max=80))),
    }
)
@_handler()
def ws_hello(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    """A page reports in with the ID it keeps in the browser."""
    who.hello(connection.user, connection.refresh_token_id, msg.get("client_id"), msg.get("name"))
    connection.send_result(msg["id"], who.snapshot(connection.user, connection.refresh_token_id))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@_handler()
def ws_subscribe(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    """Send what this page sees now and after every change; null while Who is not loaded."""
    last = [""]

    @callback
    def send() -> None:
        # Who may have been reloaded since, so always ask the current one.
        current: Who | None = hass.data.get(DOMAIN)
        snapshot = current.snapshot(connection.user, connection.refresh_token_id) if current else None
        fingerprint = json.dumps(snapshot, sort_keys=True, default=str)
        if fingerprint != last[0]:
            last[0] = fingerprint
            connection.send_message(websocket_api.event_message(msg["id"], snapshot))

    hub = listeners(hass)
    remove = hub.add(send)
    token = connection.refresh_token_id
    if token:
        hub.connected[token] += 1

    @callback
    def unsub() -> None:
        remove()
        if token:
            hub.connected[token] -= 1

    connection.subscriptions[msg["id"]] = unsub
    connection.send_result(msg["id"])
    send()


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/switch",
        vol.Required("person"): vol.Match(PERSON_ID),
        vol.Optional("pin"): vol.Any(None, pin_text),
    }
)
@_handler()
async def ws_switch(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    await who.async_switch(connection.user, connection.refresh_token_id, msg["person"], msg.get("pin"))
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/unlock", vol.Required("pin"): pin_text})
@_handler()
async def ws_unlock(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    result = await who.async_unlock(connection.user, connection.refresh_token_id, msg["pin"])
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/lock"})
@_handler()
def ws_lock(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    who.lock(connection.refresh_token_id)
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/activity"})
@_handler()
def ws_activity(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    who.activity(connection.refresh_token_id)
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/check", vol.Required("functions"): vol.All([str], vol.Length(max=100))}
)
@_handler()
def ws_check(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    """Check functions in advance, so cards can show locks. Uses up nothing."""
    connection.send_result(
        msg["id"],
        {
            key: who.check(connection.user, connection.refresh_token_id, key, consume=False)["result"]
            for key in msg["functions"]
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/check_pin", vol.Required("pin"): pin_text})
@_handler()
async def ws_check_pin(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    await who.async_check_pin(connection.user, connection.refresh_token_id, msg["pin"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/set_pin",
        vol.Optional("old"): vol.Any(None, pin_text),
        vol.Required("new"): pin_text,
    }
)
@_handler()
async def ws_set_pin(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    await who.async_set_own_pin(connection.user, connection.refresh_token_id, msg.get("old"), msg["new"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/set_picture",
        vol.Required("picture"): vol.Any(None, own_picture),
    }
)
@_handler()
async def ws_set_picture(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    await who.async_set_own_picture(connection.user, connection.refresh_token_id, msg["picture"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/rooms"})
@_handler()
def ws_rooms(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    connection.send_result(
        msg["id"], [{"area": r["area"], "name": r["name"], "person": r["person"]} for r in who.room_list()]
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/set_room",
        vol.Required("area"): str,
        vol.Required("person"): vol.Any(None, vol.Match(PERSON_ID)),
    }
)
@_handler()
async def ws_set_room(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    await who.async_set_room(msg["area"], msg["person"], connection.user, connection.refresh_token_id)
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/config"})
@_handler(admin=True)
async def ws_config(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    connection.send_result(msg["id"], await who.async_config())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/save", **SAVE_SCHEMA.schema})
@_handler(admin=True)
async def ws_save(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    await who.async_save(connection.user, msg)
    connection.send_result(msg["id"], await who.async_config())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/admin_set_pin",
        vol.Required("person"): vol.Match(PERSON_ID),
        vol.Required("pin"): vol.Any(None, pin_text),
    }
)
@_handler(admin=True)
async def ws_admin_set_pin(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    await who.async_admin_set_pin(connection.user, msg["person"], msg["pin"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/devices"})
@_handler(admin=True)
async def ws_devices(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    connection.send_result(msg["id"], await who.async_devices())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/device_update",
        vol.Required("device"): vol.Match(DEVICE_ID),
        vol.Required("fields"): DEVICE_SCHEMA,
    }
)
@_handler(admin=True)
async def ws_device_update(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    who.update_device(connection.user, msg["device"], msg["fields"])
    connection.send_result(msg["id"], await who.async_devices())


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/device_delete", vol.Required("device"): vol.Match(DEVICE_ID)}
)
@_handler(admin=True)
async def ws_device_delete(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    who.delete_device(connection.user, msg["device"])
    connection.send_result(msg["id"], await who.async_devices())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/log", **LOG_SCHEMA})
@_handler(admin=True)
async def ws_log(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    """Return log entries for the shared log, newest first."""
    names = Names(
        users={user.id: user.name for user in await hass.auth.async_get_users()},
        persons={pid: who.person_name(pid) or pid for pid in who.persons},
        devices={did: device["name"] for did, device in who.devices.items()},
        areas={area.id: area.name for area in ar.async_get(hass).async_list_areas()},
    )
    entries, describe = who.log.newest_first(), describer(msg["language"], names)
    page = await hass.async_add_executor_job(log_page, entries, describe, msg)
    if "before" not in msg:
        page["filters"] = {
            **labels(msg["language"]),
            "persons": names.persons,
            "areas": {area: names.areas.get(area, area) for area in who.rooms},
            "items": names.devices,
        }
    connection.send_result(msg["id"], page)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/export"})
@_handler(admin=True)
def ws_export(hass: HomeAssistant, connection: Connection, msg: dict[str, Any], who: Who) -> None:
    connection.send_result(msg["id"], who.export())
