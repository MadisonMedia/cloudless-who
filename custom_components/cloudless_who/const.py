"""Constants for Cloudless Who."""

from __future__ import annotations

from datetime import timedelta
from typing import Final

DOMAIN: Final = "cloudless_who"
NAME: Final = "Cloudless Who"

STORAGE_KEY: Final = f"{DOMAIN}.data"
LOG_FOLDER: Final = f"{DOMAIN}.logs"
# The last 5000 entries, as Who kept them up to 0.1.0b2.
OLD_LOG_KEY: Final = f"{DOMAIN}.log"
STORAGE_VERSION: Final = 1
SAVE_DELAY: Final = 2

PANEL_URL: Final = "cloudless-who"
PANEL_COMPONENT: Final = "cloudless-who-panel"
URL_STATIC: Final = "/cloudless_who_static"
URL_AVATAR: Final = f"/api/{DOMAIN}/avatar"
# Uploads of the picture dialog carry this name, so Who knows which ones it may delete.
UPLOAD_PREFIX: Final = "cloudless-who"

# The register of functions lives apart from the config entry, so other building blocks can
# announce their functions in any order.
DATA_FUNCTIONS: Final = f"{DOMAIN}_functions"
# So do the listeners: they survive a reload of Who.
DATA_LISTENERS: Final = f"{DOMAIN}_listeners"
SIGNAL_ROOMS: Final = f"{DOMAIN}_rooms"

EVENT_PERSON_SWITCHED: Final = f"{DOMAIN}_person_switched"
EVENT_ROOM_CHANGED: Final = f"{DOMAIN}_room_changed"

# Levels of a right.
ALLOW: Final = "allow"
PIN: Final = "pin"
DENY: Final = "deny"
LEVELS: Final = (ALLOW, PIN, DENY)

# When a person needs the PIN.
PIN_NONE: Final = "none"
PIN_LOGIN: Final = "login"
PIN_FUNCTIONS: Final = "functions"
PIN_MODES: Final = (PIN_NONE, PIN_LOGIN, PIN_FUNCTIONS)

PIN_PATTERN: Final = r"^[0-9]{4,8}\Z"
PIN_ITERATIONS: Final = 200_000
# From the fifth wrong PIN on, a person is locked for 30 s, twice as long with every further one, at most 1 h.
LOCK_AFTER: Final = 5
LOCK_FIRST: Final = 30
LOCK_MAX: Final = 3600

# How long an unlock by PIN lasts.
VALID_ACTION: Final = "action"
VALID_MINUTES: Final = "minutes"
VALID_SWITCH: Final = "switch"
VALID_MODES: Final = (VALID_ACTION, VALID_MINUTES, VALID_SWITCH)
# An unlock for one action that is never used ends after this time anyway.
ACTION_UNLOCK_LIMIT: Final = timedelta(minutes=2)

OVERLAY_TOP_RIGHT: Final = "top_right"
OVERLAY_BOTTOM_RIGHT: Final = "bottom_right"
OVERLAY_OFF: Final = "off"
OVERLAY_MODES: Final = (OVERLAY_TOP_RIGHT, OVERLAY_BOTTOM_RIGHT, OVERLAY_OFF)

SOURCE_MANUAL: Final = "manual"
REASON_MANUAL: Final = "manual"
REASON_RETURN: Final = "return"

# Who's own functions.
FUNC_ROOM: Final = f"{DOMAIN}.room"
FUNC_MANAGE: Final = f"{DOMAIN}.manage"

DEFAULT_SETTINGS: Final = {
    # Read once, when Who joins the shared Cloudless page, which has the switch now.
    "sidebar": False,
    "pin_valid": {"mode": VALID_MINUTES, "minutes": 5},
    "overlay": OVERLAY_TOP_RIGHT,
    "elevate": False,
    "device_cleanup_days": 180,
}

CHECK_INTERVAL: Final = timedelta(minutes=1)
CLEANUP_INTERVAL: Final = timedelta(days=1)

# Kinds of log entries.
LOG_SWITCH: Final = "switch"
LOG_RETURN: Final = "return"
LOG_PIN_WRONG: Final = "pin_wrong"
LOG_LOCKED: Final = "locked"
LOG_UNLOCK: Final = "unlock"
LOG_PIN_SET: Final = "pin_set"
LOG_RIGHTS: Final = "rights"
LOG_PERSONS: Final = "persons"
LOG_DEVICE: Final = "device"
LOG_ROOM: Final = "room"
