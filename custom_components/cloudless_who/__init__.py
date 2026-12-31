"""Cloudless Who: persons, rights per function with an optional PIN, a quick switch of person and rooms."""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.typing import ConfigType

from .avatars import AvatarView
from .const import DOMAIN
from .frontend import async_register_modules, async_register_panel, async_unregister_panel
from .listeners import listeners
from .services import async_register_services
from .websocket_api import async_register_websocket_commands
from .who import SIGNAL_SIDEBAR, Who

_LOGGER = logging.getLogger(__name__)

PLATFORMS = [Platform.SELECT]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type WhoConfigEntry = ConfigEntry[Who]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the websocket API, the action and the modules for every page."""
    async_register_websocket_commands(hass)
    async_register_services(hass)
    hass.http.register_view(AvatarView)
    await async_register_modules(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: WhoConfigEntry) -> bool:
    """Set up Who."""
    who = Who(hass, entry)
    await who.async_load()
    entry.runtime_data = who
    hass.data[DOMAIN] = who
    who.async_start()
    await async_register_panel(hass, bool(who.settings.get("sidebar")))

    async def _sidebar() -> None:
        await async_register_panel(hass, bool(who.settings.get("sidebar")))

    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_SIDEBAR, _sidebar))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    try:
        await who.async_start_pictures()
    except Exception:
        # Pictures reach into other integrations; Who must start without them.
        _LOGGER.warning("Could not pass on the pictures of persons", exc_info=True)
    listeners(hass).notify()
    return True


async def async_unload_entry(hass: HomeAssistant, entry: WhoConfigEntry) -> bool:
    """Unload Who."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        hass.data.pop(DOMAIN, None)
        await entry.runtime_data.async_stop()
        listeners(hass).notify()
    return unloaded


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Accept entries of earlier versions as they are.

    Who keeps its data in its own storage files, so an entry from an earlier version needs no change.
    Leaving it untouched keeps the way back to the earlier version open.
    """
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Delete what Who stored and take the page away."""
    async_unregister_panel(hass)
    await Who(hass, entry).async_remove()
