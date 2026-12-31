"""Config flow: one Who per installation, with the sidebar as option."""

from __future__ import annotations

from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.cloudless_who.const import DOMAIN


async def test_create_setup_unload(hass: HomeAssistant, setup_who) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"sidebar": True})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    entry = hass.config_entries.async_entries(DOMAIN)[0]
    assert entry.state is config_entries.ConfigEntryState.LOADED
    who = entry.runtime_data
    assert who.settings["sidebar"] is True
    assert hass.data[DOMAIN] is who

    # Only one Who per installation.
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.ABORT

    assert await hass.config_entries.async_unload(entry.entry_id)
    assert entry.state is config_entries.ConfigEntryState.NOT_LOADED
    assert DOMAIN not in hass.data


async def test_options_switch_sidebar(hass: HomeAssistant, setup_who) -> None:
    who = await setup_who()
    entry = who.entry
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.FORM
    assert result["description_placeholders"] == {"url": "/cloudless-who"}
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"sidebar": True})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert who.settings["sidebar"] is True


async def test_first_start_creates_persons(hass: HomeAssistant, setup_who, hass_admin_user) -> None:
    who = await setup_who()
    persons = {p["name"]: p for p in who.persons.values()}
    # Only HA persons with a user; HA admins become Who admins.
    assert set(persons) == {"Matt", "Regina"}
    assert persons["Matt"]["admin"] is True
    assert persons["Regina"]["admin"] is False
    assert persons["Matt"]["users"] == [hass_admin_user.id]
    assert persons["Matt"]["ha_person"] == "person.matt"
    assert who.person_info(persons["Matt"]["id"])["picture"] == "/m.jpg"
