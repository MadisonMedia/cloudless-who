<img src="https://raw.githubusercontent.com/MadisonMedia/cloudless-who/main/custom_components/cloudless_who/brand/icon@2x.png" alt="Who logo: two persons" width="120">

# Cloudless Who

A Home Assistant integration that knows who is at the dashboard. Each person gets rights per function, a PIN if wanted, and a quick switch at every tablet, without logging Home Assistant out. Rooms belong to a person, so other Cloudless building blocks can follow their settings.

[Deutsche Version](README.de.md)

> **Beta.** Persons, rights, the PIN, the switch at the dashboard and rooms assigned by hand are in. Rooms that follow presence, buttons or voice come later.

> **Scope.** Who's rights apply in the Cloudless building blocks only. Home Assistant's own entities and dashboards stay open to everyone Home Assistant lets in.

## What you get

- **Persons** on top of Home Assistant's persons. A person takes name and picture from their HA person, or gets a picture of their own, one of 284 avatars or an upload. Who shows that picture on the HA person, too, and brings the former one back when it is removed. Uploads are named `cloudless-who …` in Home Assistant, and Who deletes them once no person shows them. They can have several HA users, for example the user of the bathroom terminal.
- **Rights per person and function,** with three levels: allowed, with PIN, blocked. Regina may listen to music without a PIN, but needs it to rate, add and delete. The functions come from the building blocks that use Who.
- **An optional PIN** of 4 to 8 digits per person: none, when switching to the person, or only for functions on the PIN level. After five wrong PINs the person is locked for 30 seconds, twice as long with every further one, at most an hour. Every wrong PIN is logged. Each person sets and changes their own PIN; an admin can set, reset and remove every PIN.
- **A quick switch of person** at each dashboard: a small picture at the top right, a card for wall tablets, and a switcher other cards embed.
- **Devices.** Who recognises each browser and app by its login and finds it again after a new login. Per device: which persons can be chosen, the default person, how long a PIN lasts (one action, some minutes, or until the next switch), and whether a person may go beyond the rights of the HA user with their PIN. A tablet can have a main person it returns to after a while without use.
- **Rooms.** Turn an area on as a room and assign it a person by hand, from the card, a select or an action.
- **A page for admins** with persons, rights, devices, rooms and an export, and **a log** with filters and CSV export, shared with other building blocks. No YAML; English and German.

## Install

**Home Assistant 2026.11 or newer (Marketplace)**

[![Open your Home Assistant and show this repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=MadisonMedia&repository=cloudless-who&category=integration)

1. Use the button above, or go to **Settings → Marketplace** and add `https://github.com/MadisonMedia/cloudless-who` by link.
2. While Who is in beta, turn on pre-releases for the repository, then install it.
3. Restart Home Assistant.

**Home Assistant 2026.10 or older (HACS)**

1. In HACS, open the menu at the top right and choose **Custom repositories**.
2. Add `https://github.com/MadisonMedia/cloudless-who` with the type **Integration**.
3. Install **Cloudless Who** and restart Home Assistant.

Requires Home Assistant 2026.2 or newer.

## Set up

[![Open your Home Assistant and start setting up Who.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=cloudless_who)

1. **Add the integration:** **Settings → Devices & services → Add integration → Cloudless Who**. Who creates a person for every HA person with a user. HA admins become Who admins.
2. **Open the Who page** at `/cloudless-who`: through **Cloudless** in the settings of Home Assistant, the gear of the integration under Devices & services, or the gear in the Who card. The sliders in the header turn the entry in the settings off and one in the sidebar on.
3. **Persons and PINs:** add persons without an HA person, link further HA users, choose when a person needs their PIN, and set, reset or remove it. Each person can also set and change their own PIN, in the list of persons or on the card. The first PIN they set is asked when switching to them, unless an admin chose otherwise.
4. **Rights:** the table shows every person and every announced function. Each cell is allowed, with PIN or blocked; cells that differ from the function's default stand out. Who admins may use everything.
5. **Devices** appear once they have opened a dashboard. Name them and set them up.
6. **Rooms:** turn on the areas that should have a person.

## The card

```yaml
type: custom:cloudless-who-card
target: device        # device (the person of this device) | room (the person of a room)
area: kitchen         # only with target: room
layout: row           # row (all persons side by side) | compact (picture and name, list on tap)
show_names: true
```

The overlay at the top right can be turned off per device, for everyone on the **General** tab, or with `?who=off` in the address.

## For other building blocks

A building block lists `cloudless_who` in `after_dependencies`, announces its functions and asks Who before it acts:

```python
from custom_components.cloudless_who import api as who

# Works before Who is set up, too.
who.async_register_functions(
    hass,
    "cloudless_mixtape",
    [
        {"key": "rate", "name": {"de": "Bewerten", "en": "Rate"}, "default": "allow"},
    ],
)

# Before a protected action:
await who.async_require(hass, user_id, connection.refresh_token_id, "cloudless_mixtape.rate")
```

`async_require` raises `PinRequired` or `Unauthorized`. Websocket commands send these as `cloudless_who_pin_required` and `cloudless_who_unauthorized`; the card then calls `window.cloudlessWho.unlock()` and repeats the action.

`async_subscribe(hass, listener)` calls `listener` on every change, and when Who is loaded or unloaded. It works before Who is set up and lasts through a reload. `<cloudless-who-switcher shape="square">` embeds the switch of person with square pictures. `persons(hass)` and `rooms(hass)` list the persons and the rooms with their person. Without Who a building block works for the active HA user only.

## Entities, actions and events

- `select.<area>_person` per room, with *Nobody* and the persons.
- `cloudless_who.set_room_person` with `area` and `person` (ID, name or `none`).
- `cloudless_who_person_switched` with `device`, `device_name`, `from`, `to`, `user_id` and `reason` (`manual` or `return`).
- `cloudless_who_room_changed` with `area`, `from`, `to` and `source`.

## Development

```bash
pip install -r requirements_test.txt
pytest -q
ruff check .
ruff format --check .
```

`tests/frontend/` holds pages that show the overlay, the card and the Who page with fixed data. Serve the repository root with any local web server and open them, with `?lang=en` or `?theme=light`.

## License

MIT. The avatars come from [DiceBear](https://www.dicebear.com) and are in the public domain (CC0 1.0). The fonts for initials are under the SIL Open Font License, see `custom_components/cloudless_who/fonts/OFL.txt`.
