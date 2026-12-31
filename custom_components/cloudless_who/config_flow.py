"""Config flow: one Who per installation; the options lead to the Who page."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
import voluptuous as vol

from .const import DOMAIN, PANEL_URL

CONF_SIDEBAR = "sidebar"


class WhoConfigFlow(ConfigFlow, domain=DOMAIN):
    """Set up Who."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Create the entry; persons, rights and devices are set on the Who page."""
        if user_input is not None:
            return self.async_create_entry(title="Who", data={}, options={CONF_SIDEBAR: user_input[CONF_SIDEBAR]})
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema({vol.Required(CONF_SIDEBAR, default=False): bool}),
            description_placeholders={"url": f"/{PANEL_URL}"},
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return WhoOptionsFlow()


class WhoOptionsFlow(OptionsFlow):
    """Link to the Who page and the switch for the sidebar."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        who = getattr(self.config_entry, "runtime_data", None)
        current = bool(who.settings.get(CONF_SIDEBAR)) if who else False
        if user_input is not None:
            if who is not None and user_input[CONF_SIDEBAR] != current:
                who.settings[CONF_SIDEBAR] = user_input[CONF_SIDEBAR]
                who.store.save()
                async_dispatcher_send(self.hass, f"{DOMAIN}_sidebar")
            return self.async_create_entry(data={})
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema({vol.Required(CONF_SIDEBAR, default=current): bool}),
            description_placeholders={"url": f"/{PANEL_URL}"},
        )
