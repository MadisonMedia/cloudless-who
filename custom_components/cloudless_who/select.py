"""One select per room with the person assigned to it."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import DOMAIN, NAME, PANEL_URL, SIGNAL_ROOMS
from .model import WhoError
from .who import Who


def nobody(hass: HomeAssistant) -> str:
    return "Niemand" if (hass.config.language or "en").startswith("de") else "Nobody"


def room_unique_id(entry_id: str, area: str) -> str:
    return f"{entry_id}_room_{area}"


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Add a select per room; rooms turned on or off later follow."""
    who: Who = entry.runtime_data
    shown: dict[str, RoomPersonSelect] = {}

    # Rooms whose area went away while Who was not running leave their entity behind.
    registry = er.async_get(hass)
    wanted = {room_unique_id(entry.entry_id, area) for area in who.rooms}
    for item in er.async_entries_for_config_entry(registry, entry.entry_id):
        if item.unique_id not in wanted:
            registry.async_remove(item.entity_id)

    @callback
    def sync() -> None:
        new = [RoomPersonSelect(who, entry.entry_id, area) for area in who.rooms if area not in shown]
        for entity in new:
            shown[entity.area] = entity
        if new:
            async_add_entities(new)
        for area in [a for a in shown if a not in who.rooms]:
            entity = shown.pop(area)
            if entity.entity_id and registry.async_get(entity.entity_id):
                registry.async_remove(entity.entity_id)

    sync()
    entry.async_on_unload(async_dispatcher_connect(hass, SIGNAL_ROOMS, sync))


class RoomPersonSelect(SelectEntity):
    """The person of a room. Choosing one checks the right to assign rooms."""

    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_translation_key = "room_person"
    _attr_icon = "mdi:account-switch"

    def __init__(self, who: Who, entry_id: str, area: str) -> None:
        self.who = who
        self.area = area
        self._attr_unique_id = room_unique_id(entry_id, area)
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry_id)},
            name=NAME,
            manufacturer="Cloudless",
            model="Who",
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=f"homeassistant://{PANEL_URL}",
        )
        # select.<area>_person, independent of the device name.
        self.entity_id = f"select.{area}_person"

    @property
    def translation_placeholders(self) -> dict[str, str]:
        area = ar.async_get(self.hass).async_get_area(self.area)
        return {"area": area.name if area else self.area}

    def _names(self) -> dict[str, str | None]:
        """Shown name → person ID, unique; "nobody" first."""
        names: dict[str, str | None] = {nobody(self.hass): None}
        for person in self.who.person_list():
            name = person["name"]
            if name in names:
                name = f"{name} ({person['id']})"
            names[name] = person["id"]
        return names

    @property
    def available(self) -> bool:
        return self.area in self.who.rooms

    @property
    def options(self) -> list[str]:
        return list(self._names())

    @property
    def current_option(self) -> str | None:
        pid = self.who.room_person(self.area)
        for name, value in self._names().items():
            if value == pid:
                return name
        return None

    async def async_select_option(self, option: str) -> None:
        names = self._names()
        if option not in names:
            raise HomeAssistantError(f"Unknown person {option}")
        try:
            user = await self.who.async_user(self._context.user_id if self._context else None)
            await self.who.async_set_room(self.area, names[option], user)
        except WhoError as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN, translation_key=err.code, translation_placeholders={"area": self.area}
            ) from err

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self.who.listen(self.async_write_ha_state))
