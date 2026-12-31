"""Data model of Cloudless Who: IDs, errors and the schemas for what the page saves."""

from __future__ import annotations

from datetime import datetime
import secrets
from typing import Any

from homeassistant.exceptions import HomeAssistantError
import voluptuous as vol

from .const import LEVELS, OVERLAY_MODES, PIN_MODES, PIN_PATTERN, VALID_MINUTES, VALID_MODES

PERSON_ID = r"^p_[0-9a-f]{8}$"
DEVICE_ID = r"^d_[0-9a-f]{12}$"
CLIENT_ID = r"^[A-Za-z0-9_.:-]{4,80}$"
FUNCTION_KEY = r"^[a-z0-9_]+\.[a-z0-9_]+$"


def new_person_id() -> str:
    return f"p_{secrets.token_hex(4)}"


def new_device_id() -> str:
    return f"d_{secrets.token_hex(6)}"


class WhoError(HomeAssistantError):
    """An error the card can show; `code` goes to the websocket as it is."""

    code = "error"

    def __init__(self, message: str | None = None, **data: Any) -> None:
        super().__init__(message or self.code)
        self.data = data


class PinRequired(WhoError):
    """The action needs the PIN of the person."""

    code = "pin_required"

    def __init__(self, person: str | None) -> None:
        super().__init__(person=person)
        self.person = person


class Unauthorized(WhoError):
    """The person may not use the function."""

    code = "unauthorized"


class WrongPin(WhoError):
    code = "wrong_pin"


class Locked(WhoError):
    """Too many wrong PINs; `until` says when the lock ends."""

    code = "locked"

    def __init__(self, until: datetime) -> None:
        super().__init__(until=until.isoformat())
        self.until = until


class NotSelectable(WhoError):
    code = "not_selectable"


class NoDevice(WhoError):
    """The connection has no login of its own, so there is no device to switch."""

    code = "no_device"


class InvalidData(WhoError):
    code = "invalid"


def pin_text(value: Any) -> str:
    """A PIN of 4 to 8 digits."""
    return vol.Match(PIN_PATTERN, msg="PIN must have 4 to 8 digits")(str(value))


PIN_VALID = vol.Any(
    vol.Schema({vol.Required("mode"): vol.In([m for m in VALID_MODES if m != VALID_MINUTES])}),
    vol.Schema(
        {vol.Required("mode"): VALID_MINUTES, vol.Required("minutes"): vol.All(int, vol.Range(min=1, max=1440))}
    ),
)

PERSON_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.Match(PERSON_ID),
        vol.Required("name"): vol.All(str, vol.Strip, vol.Length(min=1, max=60)),
        vol.Optional("ha_person", default=None): vol.Any(None, vol.Match(r"^person\.[a-z0-9_]+$")),
        vol.Optional("users", default=list): [str],
        vol.Optional("admin", default=False): bool,
        vol.Optional("pin_mode", default="none"): vol.In(PIN_MODES),
        vol.Optional("picture", default=None): vol.Any(None, vol.All(str, vol.Length(max=500))),
    },
    extra=vol.REMOVE_EXTRA,
)

SETTINGS_SCHEMA = vol.Schema(
    {
        vol.Required("sidebar"): bool,
        vol.Required("pin_valid"): PIN_VALID,
        vol.Required("overlay"): vol.In(OVERLAY_MODES),
        vol.Required("elevate"): bool,
        vol.Required("device_cleanup_days"): vol.All(int, vol.Range(min=7, max=3650)),
    }
)

SAVE_SCHEMA = vol.Schema(
    {
        vol.Optional("revision"): str,
        vol.Required("persons"): [PERSON_SCHEMA],
        vol.Required("rights"): {vol.Match(PERSON_ID): {vol.Match(FUNCTION_KEY): vol.In(LEVELS)}},
        vol.Required("rooms"): [str],
        vol.Required("settings"): SETTINGS_SCHEMA,
    }
)

# Fields of a device an admin can change; None means "as in the general settings".
DEVICE_SCHEMA = vol.Schema(
    {
        vol.Optional("name"): vol.All(str, vol.Strip, vol.Length(min=1, max=60)),
        vol.Optional("persons"): vol.Any(None, [vol.Match(PERSON_ID)]),
        vol.Optional("default"): vol.Any(None, vol.Match(PERSON_ID)),
        vol.Optional("main"): vol.Any(None, vol.Match(PERSON_ID)),
        vol.Optional("return_after"): vol.Any(None, vol.All(int, vol.Range(min=1, max=1440))),
        vol.Optional("pin_valid"): vol.Any(None, PIN_VALID),
        vol.Optional("elevate"): vol.Any(None, bool),
        vol.Optional("overlay"): vol.Any(None, vol.In(OVERLAY_MODES)),
    }
)

FUNCTION_SCHEMA = vol.Schema(
    {
        vol.Required("key"): vol.Match(r"^[a-z0-9_]+$"),
        vol.Required("name"): vol.Any(str, {str: str}),
        vol.Optional("default", default="allow"): vol.In(LEVELS),
        vol.Optional("admin", default=False): bool,
    }
)
