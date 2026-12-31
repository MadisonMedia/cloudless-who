"""The log: switches, wrong PINs and changes, in a storage file of its own."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import LOG_KEY, LOG_SIZE, SAVE_DELAY, STORAGE_VERSION

TEXTS: dict[str, dict[str, Any]] = {
    "de": {
        "item": "Gerät",
        "kinds": {
            "switch": "Wechsel",
            "return": "Rücksprung",
            "pin_wrong": "Falsche PIN",
            "locked": "Gesperrt",
            "unlock": "Freigeschaltet",
            "pin_set": "PIN",
            "rights": "Rechte",
            "persons": "Personen",
            "device": "Gerät",
            "room": "Raum",
        },
        "switch": "{device}: {from} → {to}",
        "return": "{device}: zurück zu {to}",
        "pin_wrong": "Falsche PIN für {person}",
        "locked": "{person} gesperrt bis {until}",
        "unlock": "{person} freigeschaltet, {mode}",
        "pin_set": "{person} hat die eigene PIN geändert",
        "pin_set_admin": "PIN für {person} gesetzt",
        "pin_set_removed": "PIN von {person} entfernt",
        "rights": "Rechte geändert",
        "persons": "Personen geändert",
        "persons_picture": "Bild von {person} geändert",
        "persons_removed": "Personen geändert, entfernt: {removed}",
        "device_created": "{device} neu angemeldet",
        "device_changed": "Einstellungen von {device} geändert",
        "device_deleted": "{device} gelöscht",
        "device_cleanup": "{device} aufgeräumt",
        "room": "{area}: {from} → {to}",
        "modes": {"action": "eine Aktion", "minutes": "einige Minuten", "switch": "bis zum Wechsel"},
        "user": "Benutzer {user}",
        "automation": "Automation",
        "nobody": "Niemand",
        "no_person": "gelöschte Person",
        "no_device": "gelöschtes Gerät",
    },
    "en": {
        "item": "Device",
        "kinds": {
            "switch": "Switch",
            "return": "Return",
            "pin_wrong": "Wrong PIN",
            "locked": "Locked",
            "unlock": "Unlocked",
            "pin_set": "PIN",
            "rights": "Rights",
            "persons": "Persons",
            "device": "Device",
            "room": "Room",
        },
        "switch": "{device}: {from} → {to}",
        "return": "{device}: back to {to}",
        "pin_wrong": "Wrong PIN for {person}",
        "locked": "{person} locked until {until}",
        "unlock": "{person} unlocked, {mode}",
        "pin_set": "{person} changed their own PIN",
        "pin_set_admin": "PIN set for {person}",
        "pin_set_removed": "PIN of {person} removed",
        "rights": "Rights changed",
        "persons": "Persons changed",
        "persons_picture": "Picture of {person} changed",
        "persons_removed": "Persons changed, removed: {removed}",
        "device_created": "{device} signed in for the first time",
        "device_changed": "Settings of {device} changed",
        "device_deleted": "{device} deleted",
        "device_cleanup": "{device} cleaned up",
        "room": "{area}: {from} → {to}",
        "modes": {"action": "one action", "minutes": "a few minutes", "switch": "until the next switch"},
        "user": "User {user}",
        "automation": "Automation",
        "nobody": "Nobody",
        "no_person": "deleted person",
        "no_device": "deleted device",
    },
}
ICONS = {
    "switch": "mdi:account-switch",
    "return": "mdi:keyboard-return",
    "pin_wrong": "mdi:alert-circle-outline",
    "locked": "mdi:lock",
    "unlock": "mdi:lock-open-variant",
    "pin_set": "mdi:key",
    "rights": "mdi:shield-account",
    "persons": "mdi:account-group",
    "device": "mdi:tablet",
    "room": "mdi:door",
}
TONES = {"pin_wrong": "bad", "locked": "bad", "unlock": "good", "switch": "good", "return": "good"}


@dataclass
class Names:
    """What the ids in the log stand for now."""

    users: dict[str, str | None]
    persons: dict[str, str]
    devices: dict[str, str]
    areas: dict[str, str]


def _texts(language: str) -> dict[str, Any]:
    return TEXTS["de" if language.lower().startswith("de") else "en"]


def labels(language: str) -> dict[str, Any]:
    """Names of the kinds and of what `item` stands for, for the filters of the shared log."""
    texts = _texts(language)
    return {"kinds": texts["kinds"], "item": texts["item"]}


def describer(language: str, names: Names) -> Callable[[dict[str, Any]], dict[str, Any]]:
    """Return the function that puts an entry into words for the shared log."""
    texts = _texts(language)

    def person(pid: str | None) -> str:
        return names.persons.get(pid, texts["no_person"]) if pid else texts["nobody"]

    def describe(entry: dict[str, Any]) -> dict[str, Any]:
        kind, detail = entry["kind"], entry.get("detail")
        removed = entry.get("removed") or []
        if removed:
            detail = "removed"
        until = dt_util.parse_datetime(entry.get("until") or "")
        text = texts.get(f"{kind}_{detail}") or texts.get(kind) or kind
        values = {
            "device": names.devices.get(entry.get("device", ""), texts["no_device"]),
            "from": person(entry.get("person_from")),
            "to": person(entry.get("person_to")),
            "person": person(entry.get("person")),
            "area": names.areas.get(entry.get("area", ""), entry.get("area")),
            "until": f"{dt_util.as_local(until):%H:%M}" if until else "",
            "mode": texts["modes"].get(entry.get("mode"), ""),
            "removed": ", ".join(person(pid) for pid in removed),
        }
        user = entry.get("user")
        note = None
        if user:
            note = texts["user"].format(user=names.users.get(user) or user)
        elif kind in ("return", "room"):
            note = texts["automation"]
        return {
            "text": text.format_map(values),
            "note": note,
            "icon": ICONS.get(kind),
            "tone": TONES.get(kind),
            "persons": [entry.get(key) for key in ("person", "person_from", "person_to")] + removed,
            "area": entry.get("area"),
            "item": entry.get("device"),
        }

    return describe


class WhoLog:
    """Keeps the last entries, newest last."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, LOG_KEY)
        self.entries: list[dict[str, Any]] = []
        self._seq = 0

    async def async_load(self) -> None:
        stored = await self._store.async_load() or {}
        self.entries = list(stored.get("entries", []))[-LOG_SIZE:]
        self._seq = max((e.get("n", 0) for e in self.entries), default=0)

    @callback
    def add(self, kind: str, **data: Any) -> dict[str, Any]:
        self._seq += 1
        entry = {"n": self._seq, "ts": dt_util.utcnow().isoformat(), "kind": kind}
        entry.update({k: v for k, v in data.items() if v is not None})
        self.entries.append(entry)
        if len(self.entries) > LOG_SIZE:
            del self.entries[: len(self.entries) - LOG_SIZE]
        self._store.async_delay_save(lambda: {"entries": self.entries}, SAVE_DELAY)
        return entry

    async def async_flush(self) -> None:
        await self._store.async_save({"entries": self.entries})

    async def async_remove(self) -> None:
        await self._store.async_remove()
