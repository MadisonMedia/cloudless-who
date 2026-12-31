"""Serve the overlay, the card and the Who page."""

from __future__ import annotations

import hashlib
from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant

from .const import DOMAIN, PANEL_COMPONENT, PANEL_URL, URL_STATIC
from .hub import get_hub

FILES = Path(__file__).parent / "frontend"
# Loaded on every page: the overlay with window.cloudlessWho, and the card with the switcher.
GLOBAL_FILES = ("who-overlay.js", "who-card.js")
PANEL_FILE = "who-panel.js"
DATA_STATIC = f"{DOMAIN}_static"


def _version() -> str:
    """One short hash over all files, so browsers pick up a new version at once."""
    digest = hashlib.sha256()
    for path in sorted(FILES.glob("*.js")):
        digest.update(path.read_bytes())
    return digest.hexdigest()[:12]


async def _async_static(hass: HomeAssistant) -> str:
    if DATA_STATIC not in hass.data:
        await hass.http.async_register_static_paths([StaticPathConfig(URL_STATIC, str(FILES), cache_headers=True)])
        hass.data[DATA_STATIC] = await hass.async_add_executor_job(_version)
    return hass.data[DATA_STATIC]


async def async_register_modules(hass: HomeAssistant) -> None:
    """Load the overlay and the card on every page."""
    version = await _async_static(hass)
    for name in GLOBAL_FILES:
        frontend.add_extra_js_url(hass, f"{URL_STATIC}/{name}?v={version}")


async def async_register_panel(hass: HomeAssistant, sidebar: bool) -> None:
    """Register the page for admins, on the shared Cloudless page too. `sidebar` counts only the first time."""
    version = await _async_static(hass)
    await get_hub(hass).async_join(
        domain=DOMAIN,
        name="Who",
        icon="mdi:account-switch",
        order=10,
        url_path=PANEL_URL,
        component=PANEL_COMPONENT,
        module_url=f"{URL_STATIC}/{PANEL_FILE}?v={version}",
        sidebar=sidebar,
        log=True,
    )


async def async_unregister_panel(hass: HomeAssistant) -> None:
    """Take the page away for good."""
    await get_hub(hass).async_leave(DOMAIN, PANEL_URL)
