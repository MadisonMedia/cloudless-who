# Changelog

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
