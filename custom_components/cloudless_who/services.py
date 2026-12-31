"""Actions: assign a person to a room."""

from __future__ import annotations

from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
import voluptuous as vol

from .const import DOMAIN
from .model import WhoError
from .who import Who

SET_ROOM_SCHEMA = vol.Schema({vol.Required("area"): cv.string, vol.Required("person"): cv.string})


def _who(hass: HomeAssistant) -> Who:
    who = hass.data.get(DOMAIN)
    if who is None:
        raise ServiceValidationError(
            "Cloudless Who is not set up", translation_domain=DOMAIN, translation_key="not_loaded"
        )
    return who


@callback
def async_register_services(hass: HomeAssistant) -> None:
    async def set_room_person(call: ServiceCall) -> None:
        """Assign a person (ID, name or none) to a room. Called by a user, it checks the right to do so."""
        who = _who(hass)
        try:
            user = await who.async_user(call.context.user_id)
            await who.async_set_room(call.data["area"], who.resolve_person(call.data["person"]), user)
        except WhoError as err:
            raise ServiceValidationError(
                str(err),
                translation_domain=DOMAIN,
                translation_key=err.code if err.code != "invalid" else str(err),
                translation_placeholders={"area": call.data["area"]},
            ) from err

    hass.services.async_register(DOMAIN, "set_room_person", set_room_person, schema=SET_ROOM_SCHEMA)
