"""Fixtures for Cloudless Who: a household with Matt (admin) and Regina (not admin)."""

from __future__ import annotations

from unittest.mock import patch

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.cloudless_who import people
from custom_components.cloudless_who.const import DOMAIN

pytest_plugins = "pytest_homeassistant_custom_component"


@pytest.fixture
def hass_config_dir(hass_tmp_config_dir: str) -> str:
    """The log writes real files, so every test gets a folder of its own."""
    return hass_tmp_config_dir


@pytest.fixture(autouse=True)
def _enable(enable_custom_integrations: None) -> None:
    """Allow the custom integration to load."""


@pytest.fixture(autouse=True)
def _no_frontend(hass: HomeAssistant):
    """The modules and the page are not needed in the tests."""
    for component in ("frontend", "image_upload", "panel_custom"):
        hass.config.components.add(component)
    with (
        patch("custom_components.cloudless_who.async_register_modules", return_value=None),
        patch("custom_components.cloudless_who.async_register_panel", return_value=None),
        patch("custom_components.cloudless_who.async_unregister_panel", return_value=None),
    ):
        yield


@pytest.fixture(autouse=True)
def _fast_pins():
    """Fewer hash rounds, so the tests stay quick."""
    with patch.object(people, "PIN_ITERATIONS", 1000):
        yield


@pytest.fixture
async def setup_who(hass: HomeAssistant, hass_admin_user, hass_read_only_user):
    """Return a helper that sets Who up with person.matt (admin) and person.regina, and returns Who."""
    await async_setup_component(hass, "homeassistant", {})
    await async_setup_component(hass, "http", {})
    await async_setup_component(hass, "websocket_api", {})
    hass.config.language = "de"
    hass.states.async_set(
        "person.matt", "home", {"friendly_name": "Matt", "user_id": hass_admin_user.id, "entity_picture": "/m.jpg"}
    )
    hass.states.async_set("person.regina", "home", {"friendly_name": "Regina", "user_id": hass_read_only_user.id})
    hass.states.async_set("person.gast", "not_home", {"friendly_name": "Gast"})
    areas = ar.async_get(hass)
    for name in ("Küche", "Bad"):
        areas.async_create(name)

    async def _setup(options: dict | None = None):
        entry = MockConfigEntry(domain=DOMAIN, title="Cloudless Who", data={}, options=options or {})
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        return entry.runtime_data

    return _setup


def pid_of(who, name: str) -> str:
    return next(p for p, person in who.persons.items() if person["name"] == name)
