# Changelog

## 0.1.0b4

Restart Home Assistant after updating, then reload the browser or app once.

### Changed

- **The logos of the Cloudless building blocks** in the shared header, on the page for a building block that is not set up yet, and for the entry "Cloudless" in the sidebar and in the settings of Home Assistant. Home Assistant itself only draws icons in one color, so after an update of Home Assistant the two entries may show in shades of gray.

## 0.1.0b3

After updating, restart Home Assistant and reload the browser.

### Added

- **One page for Cloudless** at `/cloudless`: Who and other Cloudless building blocks share a header and are one tap apart. Unsaved changes stay while you look at another section. Sections that are not installed are gray; open one to see what it adds and to install it from the Marketplace.
- **One log for all building blocks** in the header of that page. Filter by building block, kind, person, room, device or rhythm, period and text, and save the result as CSV. It replaces the tab "Log" of the Who page; existing entries stay. Who now keeps all entries until you delete the integration, not just the last 5000. The dialog of a person leads to their entries.
- **"Cloudless" in the settings of Home Assistant,** below Devices & services. Home Assistant has no official way for this, so the entry may be missing after an update of Home Assistant. Turn it off with the sliders in the header.
- **One shared sidebar entry "Cloudless",** off by default, in the same place.
- **The rhythm of a person in Maestro** shows in the dialog of the person and opens there.

### Changed

- The gear of the integration under Devices & services opens the Who page directly.
- The switch for a sidebar entry of Who alone is gone. If it was on, the shared entry is on after the update.

## 0.1.0b2

After updating, restart Home Assistant and reload the browser.

### Added

- **Everyone sets their own PIN,** in the list of persons or from the Who card, and changes it with the current one. The first PIN a person sets is asked when switching to them, unless an admin chose otherwise. Admins still set, reset and remove every PIN on the Who page.
- **Pictures:** choose one of 284 avatars, some with one or two initials of the person in a font of your choice, or upload your own, in the list of persons, from the Who card or on the Who page. The Home Assistant person gets the same picture, unless it comes from YAML; removing it brings back the former one, and choosing another one in Home Assistant counts in Who, too. Uploads are named `cloudless-who …` in Home Assistant, and Who deletes them once no person shows them. This replaces the field for an address.
- **`<cloudless-who-switcher shape="square">`** shows the switcher with square pictures, for cards that embed it.

## 0.1.0b1

First beta. After installing, restart Home Assistant and add **Cloudless Who** under Settings → Devices & services. Who creates a person for every Home Assistant person with a user; HA admins become Who admins. Everything else is set on the Who page at `/cloudless-who`.

### Added

- **Persons** on top of Home Assistant's persons, with their name and picture, one or more HA users each, and persons without an HA person.
- **Rights per person and function** with three levels: allowed, with PIN, blocked. Other Cloudless building blocks announce their functions; Who decides.
- **An optional PIN per person,** asked when switching to the person or only for functions on the PIN level. After five wrong PINs the person is locked for a while that grows with every further one.
- **A quick switch of person** at each dashboard: a small overlay at the top right, a card of its own and a switcher other cards can embed. The HA login stays as it is.
- **Devices** found again after an app update or a new login. Per device: the persons to choose from, a default person, how long a PIN lasts, whether a person may go beyond the rights of the HA user with the PIN, and a main person to return to after a while without use.
- **Rooms:** an HA area turned on as a room gets a select with its person, an action and an event on every change.
- **A log** of switches, wrong PINs and changes, and an export of all settings as JSON.
- A Python interface and websocket commands for the other building blocks.
