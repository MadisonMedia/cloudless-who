"""The heart of Cloudless Who: persons, devices, rights and rooms of one installation."""

from __future__ import annotations

import asyncio
from collections import defaultdict
from collections.abc import Callable
from datetime import datetime, timedelta
from functools import partial
import hashlib
import json
from typing import Any

from homeassistant.auth.models import User
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EVENT_STATE_CHANGED, STATE_UNAVAILABLE
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import dt as dt_util

from .const import (
    CHECK_INTERVAL,
    CLEANUP_INTERVAL,
    DENY,
    DOMAIN,
    EVENT_PERSON_SWITCHED,
    EVENT_ROOM_CHANGED,
    FUNC_MANAGE,
    FUNC_ROOM,
    LOG_DEVICE,
    LOG_LOCKED,
    LOG_PERSONS,
    LOG_PIN_SET,
    LOG_PIN_WRONG,
    LOG_RETURN,
    LOG_RIGHTS,
    LOG_ROOM,
    LOG_SWITCH,
    LOG_UNLOCK,
    PIN,
    PIN_LOGIN,
    PIN_NONE,
    REASON_MANUAL,
    REASON_RETURN,
    SIGNAL_ROOMS,
    SOURCE_MANUAL,
)
from .devices import Unlocks, find_device, new_device
from .listeners import listeners
from .log import WhoLog
from .model import (
    InvalidData,
    Locked,
    NoDevice,
    NotSelectable,
    PinRequired,
    Unauthorized,
    WrongPin,
    new_person_id,
)
from .people import PinGuard, async_hash_pin, async_verify_pin, display_name, display_picture, ha_persons
from .pictures import async_delete_unused, async_set_ha_picture, ha_picture, image_exists, picture_replaced
from .rights import evaluate, registry
from .store import WhoStore

SIGNAL_SIDEBAR = f"{DOMAIN}_sidebar"
CLIENT_IDS_KEPT = 5


class Who:
    """Everything Who knows, with the rules that use it."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.store = WhoStore(hass)
        self.log = WhoLog(hass)
        self.functions = registry(hass)
        self.guard = PinGuard()
        self.unlocks = Unlocks()
        self.listeners = listeners(hass)
        # One check of a PIN at a time per person, so parallel guesses cannot get past the lock.
        self._pin_checks: defaultdict[str, asyncio.Lock] = defaultdict(asyncio.Lock)
        self._unsubs: list[Callable[[], None]] = []
        self._pictures = asyncio.Lock()
        self._revoke: dict[str, Callable[[], None]] = {}
        self._room_names: dict[str, str] = {}

    # --- data ---------------------------------------------------------------------------------

    @property
    def data(self) -> dict[str, Any]:
        return self.store.data

    @property
    def persons(self) -> dict[str, dict[str, Any]]:
        return self.data["persons"]

    @property
    def devices(self) -> dict[str, dict[str, Any]]:
        return self.data["devices"]

    @property
    def rooms(self) -> dict[str, dict[str, Any]]:
        return self.data["rooms"]

    @property
    def settings(self) -> dict[str, Any]:
        return self.data["settings"]

    # --- start and stop -----------------------------------------------------------------------

    async def async_load(self) -> None:
        await self.store.async_load()
        await self.log.async_load()
        if not self.data.get("initialized"):
            await self._async_create_from_ha()
            self.settings["sidebar"] = bool(self.entry.options.get("sidebar", False))
            self.data["initialized"] = True
            self.store.save()

    async def _async_create_from_ha(self) -> None:
        """At the first start, one person per HA person with an HA user. HA admins become Who admins."""
        for item in ha_persons(self.hass):
            if not item["user_id"]:
                continue
            user = await self.hass.auth.async_get_user(item["user_id"])
            pid = new_person_id()
            self.persons[pid] = {
                "id": pid,
                "name": item["name"],
                "ha_person": item["entity_id"],
                "users": [item["user_id"]],
                "admin": bool(user and user.is_admin),
                "pin_mode": PIN_NONE,
                "pin": None,
                "picture": None,
            }

    @callback
    def async_start(self) -> None:
        self._unsubs.append(
            self.functions.register(
                DOMAIN,
                [
                    {"key": "room", "name": {"de": "Raum zuordnen", "en": "Assign room"}, "default": "allow"},
                    {
                        "key": "manage",
                        "name": {"de": "Einstellungen", "en": "Settings"},
                        "default": "deny",
                        "admin": True,
                    },
                ],
            )
        )
        self._unsubs.append(self.functions.listen(self._changed))
        self._forget_lost_tokens()
        self._cleanup_devices()
        self._forget_lost_rooms()
        self._repair_references()
        self._room_names = self._names_of_rooms()
        self._unsubs.append(self.hass.bus.async_listen(ar.EVENT_AREA_REGISTRY_UPDATED, self._area_changed))
        self._unsubs.append(
            self.hass.bus.async_listen(EVENT_STATE_CHANGED, self._ha_person_changed, event_filter=_is_person)
        )
        self._unsubs.append(async_track_time_interval(self.hass, self._tick, CHECK_INTERVAL))
        self._unsubs.append(async_track_time_interval(self.hass, self._cleanup_tick, CLEANUP_INTERVAL))

    async def async_stop(self) -> None:
        for unsub in reversed(self._unsubs):
            unsub()
        self._unsubs.clear()
        for unsub in self._revoke.values():
            unsub()
        self._revoke.clear()
        await self.store.async_flush()
        await self.log.async_flush()

    async def async_start_pictures(self) -> None:
        """Pass on pictures chosen before Who did so, and tidy up."""
        async with self._pictures:
            for person in self.persons.values():
                if picture_replaced(self.hass, person):
                    # Someone chose another picture in Home Assistant while Who was not running.
                    person["picture"] = None
                    del person["ha_picture"]
            await self._async_sync_pictures(
                {pid: dict(p) for pid, p in self.persons.items() if p.get("picture") and "ha_picture" not in p}
            )
        await async_delete_unused(self.hass, self.persons)

    async def async_remove(self) -> None:
        """Give the HA persons their pictures back and delete everything Who stored."""
        await self.store.async_load()
        persons = dict(self.persons)
        self.persons.clear()
        await self._async_sync_pictures(persons)
        await self.store.async_remove()
        await self.log.async_remove()

    # --- listeners ----------------------------------------------------------------------------

    @callback
    def listen(self, listener: Callable[[], None]) -> Callable[[], None]:
        """Call `listener` on every change of persons, devices, rooms or rights."""
        return self.listeners.add(listener)

    @callback
    def _changed(self) -> None:
        self.listeners.notify()

    # --- changes in Home Assistant ------------------------------------------------------------

    @callback
    def _ha_person_changed(self, event: Event[EventStateChangedData]) -> None:
        """A new name or picture of an HA person shows at once."""
        if not any(p.get("ha_person") == event.data["entity_id"] for p in self.persons.values()):
            return
        before, after = (
            (state.name, state.attributes.get("entity_picture")) if state else None
            for state in (event.data["old_state"], event.data["new_state"])
        )
        if before == after:
            return
        state = event.data["new_state"]
        if before and after and state.state != STATE_UNAVAILABLE and not self._pictures.locked():
            # Someone chose another picture in Home Assistant: the latest choice counts, there and here.
            for person in self.persons.values():
                if (
                    person.get("ha_person") == state.entity_id
                    and "ha_picture" in person
                    and after[1] != person.get("picture")
                ):
                    old = person["picture"]
                    person["picture"] = None
                    del person["ha_picture"]
                    self.store.save()
                    if old:
                        self.hass.async_create_task(async_delete_unused(self.hass, self.persons, old))
        self._changed()

    @callback
    def _area_changed(self, event: Event[ar.EventAreaRegistryUpdatedData]) -> None:
        """Follow renamed areas; an area that is gone is no room any more."""
        if event.data["area_id"] not in self.rooms:
            return
        if event.data["action"] == "remove":
            self._forget_lost_rooms()
        elif self._names_of_rooms() != self._room_names:
            # Home Assistant keeps the name of an entity until it is set up again.
            self.hass.config_entries.async_schedule_reload(self.entry.entry_id)
        self._changed()

    def _names_of_rooms(self) -> dict[str, str]:
        return {room["area"]: room["name"] for room in self.room_list()}

    @callback
    def _forget_lost_rooms(self) -> None:
        areas = ar.async_get(self.hass)
        lost = [area for area in self.rooms if areas.async_get_area(area) is None]
        for area in lost:
            del self.rooms[area]
            self._room_names.pop(area, None)
        if lost:
            self.store.save()
            async_dispatcher_send(self.hass, SIGNAL_ROOMS)

    # --- persons ------------------------------------------------------------------------------

    def person_name(self, pid: str | None) -> str | None:
        person = self.persons.get(pid) if pid else None
        return display_name(self.hass, person) if person else None

    def person_info(self, pid: str) -> dict[str, Any]:
        person = self.persons[pid]
        return {
            "id": pid,
            "name": display_name(self.hass, person),
            "picture": display_picture(self.hass, person),
            "ha_person": person.get("ha_person"),
            "users": list(person.get("users", [])),
        }

    def person_list(self) -> list[dict[str, Any]]:
        return sorted((self.person_info(pid) for pid in self.persons), key=lambda p: p["name"].casefold())

    def person_of_user(self, user_id: str | None) -> str | None:
        if not user_id:
            return None
        for pid, person in self.persons.items():
            if user_id in person.get("users", []):
                return pid
        return None

    # --- devices ------------------------------------------------------------------------------

    def device_for_token(self, token: str | None) -> dict[str, Any] | None:
        if not token:
            return None
        for device in self.devices.values():
            if token in device["tokens"]:
                return device
        return None

    def device_setting(self, device: dict[str, Any] | None, key: str) -> Any:
        if device is not None and device.get(key) is not None:
            return device[key]
        return self.settings[key]

    def selectable(self, device: dict[str, Any] | None) -> list[str]:
        """The persons one can choose at a device, sorted by name."""
        allowed = device.get("persons") if device else None
        pids = [p for p in self.persons if allowed is None or p in allowed]
        return sorted(pids, key=lambda p: self.person_name(p).casefold())

    def active_person(self, user_id: str | None, token: str | None) -> str | None:
        """The person that counts: the device's active one, else the one of the HA user, else none.

        At a device limited to certain persons only these count.
        """
        device = self.device_for_token(token)
        if device and device.get("active") in self.persons:
            return device["active"]
        pid = self.person_of_user(user_id)
        if device and pid not in self.selectable(device):
            return None
        return pid

    def _fallback_person(self, device: dict[str, Any]) -> str | None:
        """Who counts at a device whose active person is gone or may not be chosen there."""
        selectable = self.selectable(device)
        for pid in (device.get("default"), device.get("main"), self.person_of_user(device.get("user"))):
            if pid in selectable:
                return pid
        if device.get("persons") is None:
            return None
        # Nobody gets in without the PIN to switch, so take the first person without one.
        return next((pid for pid in selectable if not self._pin_on_switch(pid)), None)

    def _pin_on_switch(self, pid: str) -> bool:
        person = self.persons[pid]
        return bool(person.get("pin")) and person.get("pin_mode") == PIN_LOGIN

    @callback
    def hello(self, user: User, token: str | None, client_id: str | None, name: str | None) -> dict | None:
        """A page reports in; find its device or create it."""
        if not token:
            return None
        now = dt_util.utcnow()
        device = find_device(self.devices, token, client_id, user.id)
        changed = False
        if device is None:
            person = self.person_of_user(user.id)
            device = new_device((name or "").strip()[:60] or user.name or "?", user.id, person, now)
            self.devices[device["id"]] = device
            self.log.add(LOG_DEVICE, device=device["id"], user=user.id, detail="created")
            changed = True
        if token not in device["tokens"]:
            device["tokens"].append(token)
            changed = True
        self._watch_token(token)
        if client_id and client_id not in device["client_ids"]:
            device["client_ids"] = [*device["client_ids"], client_id][-CLIENT_IDS_KEPT:]
        device["user"] = user.id
        device["last_seen"] = now.isoformat()
        self._check_return(device, now)
        self.store.save()
        if changed:
            self._changed()
        return device

    @callback
    def activity(self, token: str | None) -> None:
        device = self.device_for_token(token)
        if device is None:
            return
        device["last_activity"] = device["last_seen"] = dt_util.utcnow().isoformat()
        self.store.save()

    def _watch_token(self, token: str) -> None:
        """Forget the login when HA revokes it, for example when someone logs out."""
        if token in self._revoke:
            return
        self._revoke[token] = self.hass.auth.async_register_revoke_token_callback(
            token, partial(self._token_revoked, token)
        )

    @callback
    def _token_revoked(self, token: str) -> None:
        self._revoke.pop(token, None)
        for device in self.devices.values():
            if token in device["tokens"]:
                device["tokens"].remove(token)
                self.unlocks.end(device["id"], token)
        self.store.save()
        self._changed()

    def _forget_lost_tokens(self) -> None:
        """Remove logins that no longer exist; watch the others."""
        changed = False
        for device in self.devices.values():
            kept = [t for t in device["tokens"] if self.hass.auth.async_get_refresh_token(t) is not None]
            if kept != device["tokens"]:
                device["tokens"] = kept
                changed = True
            for token in kept:
                self._watch_token(token)
        if changed:
            self.store.save()

    async def _cleanup_tick(self, _now: datetime) -> None:
        self._cleanup_devices()
        await async_delete_unused(self.hass, self.persons)

    @callback
    def _cleanup_devices(self) -> None:
        days = int(self.settings.get("device_cleanup_days") or 180)
        now = dt_util.utcnow()
        # A wall tablet can stay connected for months without a new hello.
        for device in self.devices.values():
            if any(self.listeners.connected[token] for token in device["tokens"]):
                device["last_seen"] = now.isoformat()
        limit = now - timedelta(days=days)
        old = [d for d in self.devices.values() if _parse(d.get("last_seen")) < limit]
        for device in old:
            self._delete_device(device["id"])
            self.log.add(LOG_DEVICE, device=device["id"], detail="cleanup")
        if old:
            self.store.save()
            self._changed()

    def _delete_device(self, did: str) -> None:
        device = self.devices.pop(did)
        self.unlocks.end(did)
        for token in device["tokens"]:
            if unsub := self._revoke.pop(token, None):
                unsub()

    # --- switching and PIN --------------------------------------------------------------------

    async def async_switch(self, user: User, token: str | None, pid: str, pin: str | None = None) -> None:
        device = self.device_for_token(token)
        if device is None:
            raise NoDevice
        if pid not in self.selectable(device):
            raise NotSelectable
        person = self.persons[pid]
        has_pin = bool(person.get("pin"))
        verified = False
        if has_pin and pin is not None:
            await self._async_verify(person, pin, device, user)
            verified = True
            if pid not in self.selectable(device):
                raise NotSelectable
        elif has_pin and person.get("pin_mode") == PIN_LOGIN and device.get("active") != pid:
            raise PinRequired(pid)
        # Someone is using the device, so the time until the return to the main person starts again.
        device["last_activity"] = dt_util.utcnow().isoformat()
        if device.get("active") != pid:
            self._set_active(device, pid, user.id, REASON_MANUAL)
        if verified and token:
            self._grant(device, token, pid, user)
        self.store.save()
        self._changed()

    async def async_unlock(self, user: User, token: str | None, pin: str) -> dict[str, Any]:
        device = self.device_for_token(token)
        pid = self.active_person(user.id, token)
        if device is None or token is None:
            raise NoDevice
        if pid is None:
            raise Unauthorized
        person = self.persons[pid]
        if not person.get("pin"):
            raise InvalidData("no_pin")
        await self._async_verify(person, pin, device, user)
        unlock = self._grant(device, token, pid, user)
        self._changed()
        return {"until": unlock.until.isoformat() if unlock.until else None, "mode": unlock.mode}

    @callback
    def lock(self, token: str | None) -> None:
        device = self.device_for_token(token)
        if device is not None and self.unlocks.end(device["id"], token):
            self._changed()

    async def async_check_pin(self, user: User, token: str | None, pin: str) -> None:
        """Check the PIN of the active person, before it chooses a new one. Unlocks nothing."""
        pid = self.active_person(user.id, token)
        if pid is None:
            raise Unauthorized
        if not self.persons[pid].get("pin"):
            raise InvalidData("no_pin")
        await self._async_verify(self.persons[pid], pin, self.device_for_token(token), user)

    async def async_set_own_pin(self, user: User, token: str | None, old: str | None, new: str) -> None:
        pid = self.active_person(user.id, token)
        if pid is None:
            raise Unauthorized
        person = self.persons[pid]
        first = not person.get("pin")
        if not first:
            if old is None:
                raise PinRequired(pid)
            await self._async_verify(person, old, self.device_for_token(token), user)
        await self._async_store_pin(pid, new)
        if first and self.persons[pid].get("pin_mode") == PIN_NONE:
            # A PIN that is never asked for would protect nothing.
            self.persons[pid]["pin_mode"] = PIN_LOGIN
        self.unlocks.end_person(pid)
        self.log.add(LOG_PIN_SET, person=pid, user=user.id)
        self.store.save()
        self._changed()

    async def _async_sync_pictures(self, before: dict[str, dict[str, Any]]) -> None:
        """Pass pictures on to the HA persons after a change; `before` holds the persons concerned as they were.

        `ha_picture` keeps the picture the HA person had before. Removing the own one brings it back. All former
        pictures come back first, so a person who takes over an HA person remembers the right one.
        """
        for pid, old in before.items():
            new = self.persons.get(pid)
            if "ha_picture" not in old:
                continue
            if new and new.get("picture") and new.get("ha_person") == old.get("ha_person"):
                continue
            if ha_picture(self.hass, old["ha_person"]) == old["picture"]:
                await async_set_ha_picture(self.hass, old["ha_person"], self._former_picture(old))
            if new is not None:
                new.pop("ha_picture", None)
        for pid in before:
            new = self.persons.get(pid)
            if new and new.get("picture") and new.get("ha_person"):
                shown = ha_picture(self.hass, new["ha_person"])
                if shown == new["picture"] or await async_set_ha_picture(self.hass, new["ha_person"], new["picture"]):
                    new.setdefault("ha_picture", shown)
        for pid, old in before.items():
            if old.get("picture") and self.persons.get(pid, {}).get("picture") != old["picture"]:
                await async_delete_unused(self.hass, self.persons, old["picture"])
        self.store.save()

    def _former_picture(self, person: dict[str, Any]) -> str | None:
        """What the HA person shows again without the own picture."""
        former = person.get("ha_picture")
        return former if image_exists(self.hass, former) else None

    async def async_set_own_picture(self, user: User, token: str | None, picture: str | None) -> None:
        """Choose the picture of the active person; None brings back the former one of the HA person."""
        pid = self.active_person(user.id, token)
        if pid is None:
            raise Unauthorized
        if not image_exists(self.hass, picture):
            raise InvalidData("bad_image")
        async with self._pictures:
            if pid not in self.persons:
                raise InvalidData("unknown_person")
            if self.persons[pid].get("picture") == picture:
                return
            old = dict(self.persons[pid])
            self.persons[pid]["picture"] = picture
            await self._async_sync_pictures({pid: old})
        self.log.add(LOG_PERSONS, person=pid, user=user.id, detail="picture")
        self.store.save()
        self._changed()

    async def async_admin_set_pin(self, user: User, pid: str, pin: str | None) -> None:
        if pid not in self.persons:
            raise InvalidData("unknown_person")
        await self._async_store_pin(pid, pin)
        self.guard.forget(pid)
        self.unlocks.end_person(pid)
        self.log.add(LOG_PIN_SET, person=pid, user=user.id, detail="admin" if pin else "removed")
        self.store.save()
        self._changed()

    async def _async_store_pin(self, pid: str, pin: str | None) -> None:
        hashed = await async_hash_pin(self.hass, pin) if pin else None
        # Saving on the Who page replaces the persons, so look the person up after the wait.
        if pid not in self.persons:
            raise InvalidData("unknown_person")
        self.persons[pid]["pin"] = hashed

    async def _async_verify(self, person: dict, pin: str, device: dict | None, user: User | None) -> None:
        async with self._pin_checks[person["id"]]:
            await self._async_verify_one(person, pin, device, user)

    async def _async_verify_one(self, person: dict, pin: str, device: dict | None, user: User | None) -> None:
        pid = person["id"]
        now = dt_util.utcnow()
        if until := self.guard.locked_until(pid, now):
            raise Locked(until)
        if await async_verify_pin(self.hass, pin, person.get("pin")):
            self.guard.succeeded(pid)
            return
        until = self.guard.failed(pid, now)
        device_id = device["id"] if device else None
        user_id = user.id if user else None
        self.log.add(LOG_PIN_WRONG, person=pid, device=device_id, user=user_id)
        if until:
            self.log.add(LOG_LOCKED, person=pid, device=device_id, user=user_id, until=until.isoformat())
            self._changed()
            raise Locked(until)
        raise WrongPin

    def _grant(self, device: dict, token: str, pid: str, user: User):
        unlock = self.unlocks.grant(
            device["id"], token, pid, self.device_setting(device, "pin_valid"), dt_util.utcnow()
        )
        self.log.add(LOG_UNLOCK, person=pid, device=device["id"], user=user.id, mode=unlock.mode)
        return unlock

    def _set_active(self, device: dict, pid: str | None, user_id: str | None, reason: str) -> None:
        before = device.get("active")
        device["active"] = pid
        self.unlocks.end(device["id"])
        self.log.add(
            LOG_RETURN if reason == REASON_RETURN else LOG_SWITCH,
            device=device["id"],
            user=user_id,
            person_from=before,
            person_to=pid,
        )
        self.hass.bus.async_fire(
            EVENT_PERSON_SWITCHED,
            {
                "device": device["id"],
                "device_name": device["name"],
                "from": before,
                "to": pid,
                "user_id": user_id,
                "reason": reason,
            },
        )

    def _check_return(self, device: dict, now: datetime) -> bool:
        """Back to the main person after a while without use."""
        main, after = device.get("main"), device.get("return_after")
        if not main or not after or device.get("active") == main or main not in self.selectable(device):
            return False
        if _parse(device.get("last_activity")) > now - timedelta(minutes=int(after)):
            return False
        self._set_active(device, main, None, REASON_RETURN)
        return True

    @callback
    def _tick(self, now: datetime) -> None:
        returned = [d for d in self.devices.values() if self._check_return(d, dt_util.utcnow())]
        expired = self.unlocks.expire(dt_util.utcnow())
        if returned:
            self.store.save()
        if returned or expired:
            self._changed()

    # --- rights -------------------------------------------------------------------------------

    async def async_user(self, user_id: str | None) -> User | None:
        """The HA user of a call, None for automations. An ID without a user must not pass as an automation."""
        if not user_id:
            return None
        if (user := await self.hass.auth.async_get_user(user_id)) is None:
            raise Unauthorized("unknown_user")
        return user

    def check(self, user: User | None, token: str | None, key: str, consume: bool = True) -> dict[str, Any]:
        """Check a function for the person that counts at this connection."""
        user_id = user.id if user else None
        device = self.device_for_token(token)
        pid = self.active_person(user_id, token)
        person = self.persons.get(pid) if pid else None
        unlock = self.unlocks.get(device["id"], token, pid, dt_util.utcnow()) if device is not None and pid else None
        if pid is None and device is not None and device.get("persons") is not None:
            # A device limited to certain persons, and none of them is active.
            return {"result": DENY, "person": None, "reason": "no_person"}
        result, reason = evaluate(
            self.functions.get(key),
            person,
            self.data["rights"].get(pid, {}).get(key) if pid else None,
            user_admin=user is None or user.is_admin,
            elevate=bool(self.device_setting(device, "elevate")),
            has_pin=bool(person and person.get("pin")),
            unlocked=unlock is not None,
        )
        if consume and reason == "unlocked" and device is not None and token and self.unlocks.use(device["id"], token):
            self._changed()
        return {"result": result, "person": pid, "reason": reason}

    def require(self, user: User | None, token: str | None, key: str) -> str | None:
        """Check and raise PinRequired or Unauthorized; return the person on success."""
        checked = self.check(user, token, key)
        if checked["result"] == PIN:
            raise PinRequired(checked["person"])
        if checked["result"] == DENY:
            raise Unauthorized(checked["reason"], person=checked["person"], function=key)
        return checked["person"]

    # --- rooms --------------------------------------------------------------------------------

    def room_person(self, area: str) -> str | None:
        room = self.rooms.get(area)
        return room.get("person") if room else None

    def room_list(self) -> list[dict[str, Any]]:
        areas = ar.async_get(self.hass)
        result = []
        for area_id, room in self.rooms.items():
            area = areas.async_get_area(area_id)
            result.append(
                {
                    "area": area_id,
                    "name": area.name if area else area_id,
                    "person": room.get("person"),
                    "source": room.get("source"),
                    "since": room.get("since"),
                }
            )
        return sorted(result, key=lambda r: r["name"].casefold())

    def resolve_person(self, value: str | None) -> str | None:
        """A person by ID or name; None or "none" for nobody."""
        if value is None or value == "none" or value == "":
            return None
        if value in self.persons:
            return value
        for pid in self.persons:
            if self.person_name(pid).casefold() == value.casefold():
                return pid
        raise InvalidData("unknown_person")

    async def async_set_room(
        self, area: str, pid: str | None, user: User | None, token: str | None = None, source: str = SOURCE_MANUAL
    ) -> None:
        if area not in self.rooms:
            raise InvalidData("unknown_room")
        if pid is not None and pid not in self.persons:
            raise InvalidData("unknown_person")
        if user is not None:
            self.require(user, token, FUNC_ROOM)
        room = self.rooms[area]
        before = room.get("person")
        if before == pid:
            return
        room.update(person=pid, source=source, since=dt_util.utcnow().isoformat())
        self.log.add(LOG_ROOM, area=area, user=user.id if user else None, person_from=before, person_to=pid)
        self.hass.bus.async_fire(EVENT_ROOM_CHANGED, {"area": area, "from": before, "to": pid, "source": source})
        self.store.save()
        self._changed()

    # --- administration -----------------------------------------------------------------------

    def _admin_person(self, person: dict[str, Any]) -> dict[str, Any]:
        result = {k: v for k, v in person.items() if k not in ("pin", "ha_picture")}
        result["has_pin"] = bool(person.get("pin"))
        result["display_name"] = display_name(self.hass, person)
        result["display_picture"] = display_picture(self.hass, person)
        if "ha_picture" in person:
            result["former_picture"] = self._former_picture(person)
        return result

    def _revision(self) -> str:
        """Fingerprint of what the page saves, to notice changes made elsewhere in the meantime."""
        content = [
            {pid: {k: v for k, v in p.items() if k not in ("pin", "ha_picture")} for pid, p in self.persons.items()},
            self.data["rights"],
            sorted(self.rooms),
            self.settings,
        ]
        return hashlib.sha256(json.dumps(content, sort_keys=True).encode()).hexdigest()[:16]

    async def async_config(self) -> dict[str, Any]:
        users = [
            {"id": u.id, "name": u.name, "is_admin": u.is_admin}
            for u in await self.hass.auth.async_get_users()
            if not u.system_generated and u.is_active
        ]
        areas = [{"area_id": a.id, "name": a.name} for a in ar.async_get(self.hass).async_list_areas()]
        return {
            "revision": self._revision(),
            "persons": [self._admin_person(p) for p in self.persons.values()],
            "rights": self.data["rights"],
            "rooms": self.room_list(),
            "settings": self.settings,
            "functions": [f.as_dict() for f in self.functions.all()],
            "ha_persons": ha_persons(self.hass),
            "users": sorted(users, key=lambda u: (u["name"] or "").casefold()),
            "areas": sorted(areas, key=lambda a: a["name"].casefold()),
        }

    async def async_save(self, user: User, payload: dict[str, Any]) -> None:
        """Replace persons, rights, rooms and settings by what the page sends."""
        async with self._pictures:
            before = {pid: dict(person) for pid, person in self.persons.items()}
            self._save(user, payload)
            await self._async_sync_pictures({**{pid: {} for pid in self.persons}, **before})
        self._changed()

    @callback
    def _save(self, user: User, payload: dict[str, Any]) -> None:
        if payload.get("revision") not in (None, self._revision()):
            raise InvalidData("outdated")
        persons = payload["persons"]
        ids = [p["id"] for p in persons]
        if len(set(ids)) != len(ids):
            raise InvalidData("duplicate_person")
        users = [u for p in persons for u in p["users"]]
        if len(set(users)) != len(users):
            raise InvalidData("user_twice")
        if persons and not any(p["admin"] for p in persons):
            raise InvalidData("no_admin")
        areas = ar.async_get(self.hass)
        if any(areas.async_get_area(a) is None for a in payload["rooms"]):
            raise InvalidData("unknown_room")

        new_persons = {}
        for item in persons:
            prior = self.persons.get(item["id"], {})
            new_persons[item["id"]] = {**item, "pin": prior.get("pin")}
            if "ha_picture" in prior:
                new_persons[item["id"]]["ha_picture"] = prior["ha_picture"]
        removed = set(self.persons) - set(new_persons)
        persons_changed = new_persons != self.persons
        self.data["persons"] = new_persons

        rights = {pid: dict(levels) for pid, levels in payload["rights"].items() if pid in new_persons and levels}
        rights_changed = rights != self.data["rights"]
        self.data["rights"] = rights

        now = dt_util.utcnow().isoformat()
        rooms = {}
        for area in payload["rooms"]:
            rooms[area] = self.rooms.get(area) or {"area": area, "person": None, "source": SOURCE_MANUAL, "since": now}
        rooms_changed = set(rooms) != set(self.rooms)
        self.data["rooms"] = rooms

        sidebar_changed = payload["settings"]["sidebar"] != self.settings.get("sidebar")
        self.data["settings"] = dict(payload["settings"])

        for pid in removed:
            self.guard.forget(pid)
            self.unlocks.end_person(pid)
        self._repair_references()
        if persons_changed:
            self.log.add(LOG_PERSONS, user=user.id, removed=sorted(removed) or None)
        if rights_changed:
            self.log.add(LOG_RIGHTS, user=user.id)
        self.store.save()
        if rooms_changed:
            self._room_names = self._names_of_rooms()
            async_dispatcher_send(self.hass, SIGNAL_ROOMS)
        if sidebar_changed:
            async_dispatcher_send(self.hass, SIGNAL_SIDEBAR)

    def _repair_references(self) -> None:
        """Remove references to persons that no longer exist."""
        for device in self.devices.values():
            if device.get("persons") is not None:
                device["persons"] = [p for p in device["persons"] if p in self.persons]
            selectable = self.selectable(device)
            for key in ("default", "main"):
                if device.get(key) not in selectable:
                    device[key] = None
            if device.get("active") not in selectable:
                device["active"] = self._fallback_person(device)
        for room in self.rooms.values():
            if room.get("person") not in self.persons:
                room["person"] = None

    async def async_devices(self) -> list[dict[str, Any]]:
        names = {u.id: u.name for u in await self.hass.auth.async_get_users()}
        result = []
        for device in self.devices.values():
            item = {k: v for k, v in device.items() if k not in ("tokens", "client_ids")}
            item["user_name"] = names.get(device.get("user"))
            item["logins"] = len(device["tokens"])
            result.append(item)
        return sorted(result, key=lambda d: d.get("last_seen") or "", reverse=True)

    @callback
    def update_device(self, user: User, did: str, fields: dict[str, Any]) -> None:
        device = self.devices.get(did)
        if device is None:
            raise InvalidData("unknown_device")
        for key in ("default", "main"):
            if fields.get(key) and fields[key] not in self.persons:
                raise InvalidData("unknown_person")
        if fields.get("persons") is not None and any(p not in self.persons for p in fields["persons"]):
            raise InvalidData("unknown_person")
        device.update(fields)
        self._repair_references()
        self.log.add(LOG_DEVICE, device=did, user=user.id, detail="changed")
        self.store.save()
        self._changed()

    @callback
    def delete_device(self, user: User, did: str) -> None:
        if did not in self.devices:
            raise InvalidData("unknown_device")
        self._delete_device(did)
        self.log.add(LOG_DEVICE, device=did, user=user.id, detail="deleted")
        self.store.save()
        self._changed()

    def export(self) -> dict[str, Any]:
        """Everything except PIN hashes and logins."""
        return {
            "domain": DOMAIN,
            "version": 1,
            "exported": dt_util.utcnow().isoformat(),
            "persons": [self._admin_person(p) for p in self.persons.values()],
            "rights": self.data["rights"],
            "devices": [
                {k: v for k, v in d.items() if k not in ("tokens", "client_ids")} for d in self.devices.values()
            ],
            "rooms": list(self.rooms.values()),
            "settings": self.settings,
            "functions": [f.as_dict() for f in self.functions.all()],
        }

    # --- what a page sees ---------------------------------------------------------------------

    def snapshot(self, user: User, token: str | None) -> dict[str, Any]:
        now = dt_util.utcnow()
        device = self.device_for_token(token)
        pid = self.active_person(user.id, token)
        active = None
        if pid:
            unlock = self.unlocks.get(device["id"], token, pid, now) if device else None
            active = {
                **self._public(pid, now),
                "unlocked": unlock is not None,
                "unlocked_until": unlock.until.isoformat() if unlock and unlock.until else None,
                "unlock_mode": unlock.mode if unlock else None,
            }
        until = self.guard.locked_until(pid, now) if pid else None
        return {
            "device": {
                "id": device["id"],
                "name": device["name"],
                "overlay": self.device_setting(device, "overlay"),
                "main": device.get("main"),
            }
            if device
            else None,
            "active": active,
            "persons": [self._public(p, now) for p in self.selectable(device)] if device else [],
            "locked_until": until.isoformat() if until else None,
            "is_admin": user.is_admin,
            "can_manage": self.check(user, token, FUNC_MANAGE, consume=False)["result"],
            # Rooms with their person, and everyone a room can belong to, so room cards need no device.
            "rooms": [{"area": r["area"], "name": r["name"], "person": r["person"]} for r in self.room_list()],
            "room_persons": [self._public(p, now) for p in self.selectable(None)],
        }

    def _public(self, pid: str, now: datetime) -> dict[str, Any]:
        person = self.persons[pid]
        until = self.guard.locked_until(pid, now)
        return {
            "id": pid,
            "name": display_name(self.hass, person),
            "picture": display_picture(self.hass, person),
            "own_picture": bool(person.get("picture")),
            "has_pin": bool(person.get("pin")),
            "pin_on_switch": self._pin_on_switch(pid),
            "locked_until": until.isoformat() if until else None,
        }


@callback
def _is_person(data: EventStateChangedData) -> bool:
    return data["entity_id"].startswith("person.")


def _parse(value: str | None) -> datetime:
    parsed = dt_util.parse_datetime(value) if value else None
    return parsed or datetime.min.replace(tzinfo=dt_util.UTC)
