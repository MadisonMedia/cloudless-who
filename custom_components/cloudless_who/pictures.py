"""Pictures: passing a choice on to the HA person, and deleting uploads nobody uses any more.

Home Assistant offers other integrations no way to change a person or to delete an upload, so this reaches into
the person and image_upload integrations. Should they change, the pictures in Who keep working.
"""

from __future__ import annotations

from datetime import timedelta
import logging
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from .const import UPLOAD_PREFIX

_LOGGER = logging.getLogger(__name__)
UPLOADED = re.compile(r"^/api/image/serve/([0-9a-f]{32})/")
# A page may have uploaded a picture that is not saved yet.
UNUSED_AFTER = timedelta(days=1)


def _ha_item(hass: HomeAssistant, entity_id: str) -> tuple[Any, dict[str, Any]] | None:
    """The collection and the stored data of an HA person; None if it comes from YAML."""
    entry = er.async_get(hass).async_get(entity_id)
    if entry is None or entry.platform != "person":
        return None
    try:
        data = hass.data["person"]
        # An object since Home Assistant 2026.12, a tuple before.
        storage = data.storage_collection if hasattr(data, "storage_collection") else data[1]
        item = storage.data.get(entry.unique_id)
    except (KeyError, IndexError, TypeError, AttributeError):
        _LOGGER.warning("Could not read the stored data of %s", entity_id, exc_info=True)
        return None
    return (storage, item) if item is not None else None


def picture_replaced(hass: HomeAssistant, person: dict[str, Any]) -> bool:
    """Whether the HA person shows another picture than the one Who passed on."""
    if "ha_picture" not in person or not person.get("ha_person"):
        return False
    found = _ha_item(hass, person["ha_person"])
    return found is not None and found[1].get("picture") != person.get("picture")


def ha_picture(hass: HomeAssistant, entity_id: str) -> str | None:
    if found := _ha_item(hass, entity_id):
        return found[1].get("picture")
    state = hass.states.get(entity_id)
    return state.attributes.get("entity_picture") if state else None


async def async_set_ha_picture(hass: HomeAssistant, entity_id: str, picture: str | None) -> bool:
    """Set the picture of an HA person; False if it cannot be changed, for example because it comes from YAML."""
    found = _ha_item(hass, entity_id)
    if found is None:
        return False
    storage, item = found
    try:
        # Without the trackers the update would reset them.
        await storage.async_update_item(
            item["id"], {"picture": picture, "device_trackers": list(item["device_trackers"])}
        )
    except Exception:
        _LOGGER.warning("Could not change the picture of %s", entity_id, exc_info=True)
        return False
    return True


def _images(hass: HomeAssistant) -> Any:
    images = hass.data.get("image_upload")
    return images if isinstance(getattr(images, "data", None), dict) else None


def image_exists(hass: HomeAssistant, picture: str | None) -> bool:
    """Whether an uploaded picture is still there. Other addresses count as existing."""
    match = UPLOADED.match(picture or "")
    images = _images(hass)
    return match is None or images is None or match[1] in images.data


async def async_delete_unused(
    hass: HomeAssistant, persons: dict[str, dict[str, Any]], picture: str | None = None
) -> None:
    """Delete `picture`, or without it all older uploads, if it came from Who and no person shows it."""
    images = _images(hass)
    if images is None:
        return
    shown = [value for p in persons.values() for value in (p.get("picture"), p.get("ha_picture"))]
    shown += [state.attributes.get("entity_picture") for state in hass.states.async_all("person")]
    used = {match[1] for value in shown if (match := UPLOADED.match(value or ""))}
    if picture is not None:
        match = UPLOADED.match(picture)
        ids = [match[1]] if match else []
    else:
        limit = dt_util.utcnow() - UNUSED_AFTER
        ids = [
            image_id
            for image_id, item in images.data.items()
            if (uploaded := dt_util.parse_datetime(item.get("uploaded_at") or "")) and uploaded < limit
        ]
    for image_id in ids:
        item = images.data.get(image_id)
        if item is None or image_id in used or not str(item.get("name", "")).startswith(UPLOAD_PREFIX):
            continue
        try:
            await images.async_delete_item(image_id)
        except Exception:
            _LOGGER.warning("Could not delete the uploaded picture %s", image_id, exc_info=True)
