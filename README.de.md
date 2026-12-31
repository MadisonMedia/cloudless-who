<img src="https://raw.githubusercontent.com/MadisonMedia/cloudless-who/main/custom_components/cloudless_who/brand/icon@2x.png" alt="Who-Logo: zwei Personen" width="120">

# Cloudless Who

Eine Home-Assistant-Integration, die weiß, wer am Dashboard steht. Jede Person bekommt Rechte pro Funktion, auf Wunsch eine PIN und an jedem Tablet einen schnellen Personenwechsel, ohne dass Home Assistant sich abmeldet. Räume gehören einer Person, damit andere Cloudless-Bausteine ihren Einstellungen folgen können.

[English version](README.md)

> **Beta.** Personen, Rechte, PIN, der Wechsel am Dashboard und Räume, die von Hand zugeordnet werden, sind fertig. Räume, die Anwesenheit, Tastern oder Sprache folgen, kommen später.

> **Geltungsbereich.** Die Rechte von Who gelten nur in den Cloudless-Bausteinen. Die eigenen Entitäten und Dashboards von Home Assistant bleiben für alle erreichbar, die Home Assistant hereinlässt.

## Was du bekommst

- **Personen** über den Personen von Home Assistant. Eine Person übernimmt Name und Bild ihrer HA-Person oder bekommt ein eigenes Bild, einen von 284 Avataren oder einen Upload. Who zeigt dieses Bild auch an der HA-Person und bringt das vorige zurück, wenn es entfernt wird. Uploads heißen in Home Assistant `cloudless-who …`, und Who löscht sie, sobald keine Person sie mehr zeigt. Sie kann mehrere HA-Benutzer haben, etwa den Benutzer des Bad-Terminals.
- **Rechte pro Person und Funktion** in drei Stufen: erlaubt, mit PIN, gesperrt. Regina darf ohne PIN Musik hören, zum Bewerten, Hinzufügen und Löschen braucht sie die PIN. Die Funktionen melden die Bausteine an, die Who nutzen.
- **Eine optionale PIN** mit 4 bis 8 Ziffern pro Person: keine, beim Wechsel zur Person oder nur bei Funktionen mit der Stufe PIN. Nach fünf falschen PINs ist die Person 30 Sekunden gesperrt, mit jedem weiteren Fehler doppelt so lange, höchstens eine Stunde. Jeder Fehlversuch steht im Protokoll. Jede Person setzt und ändert ihre eigene PIN. Ein Admin kann jede PIN setzen, zurücksetzen und entfernen.
- **Ein schneller Personenwechsel** an jedem Dashboard: ein kleines Bild oben rechts, eine Karte für Wand-Tablets und ein Wähler, den andere Karten einbetten.
- **Geräte.** Who erkennt jeden Browser und jede App an der Anmeldung und findet sie nach einer neuen Anmeldung wieder. Pro Gerät stellst du ein: welche Personen wählbar sind, die Standardperson, wie lange eine PIN gilt (eine Aktion, einige Minuten oder bis zum nächsten Wechsel) und ob eine Person mit ihrer PIN mehr darf als der angemeldete HA-Benutzer. Ein Tablet kann eine Hauptperson haben, zu der es nach einer Weile ohne Bedienung zurückkehrt.
- **Räume.** Schalte einen Bereich als Raum ein und ordne ihm von Hand eine Person zu: über die Karte, eine Auswahl-Entität oder eine Aktion.
- **Eine Seite für Admins** mit Personen, Rechten, Geräten, Räumen und Export, dazu **ein Protokoll** mit Filtern und CSV-Export, gemeinsam mit anderen Bausteinen. Kein YAML, Deutsch und Englisch.

## Installation

**Home Assistant 2026.11 oder neuer (Marketplace)**

[![Öffne dein Home Assistant und zeige dieses Repository im Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=MadisonMedia&repository=cloudless-who&category=integration)

1. Nutze den Knopf oben oder füge unter **Einstellungen → Marketplace** `https://github.com/MadisonMedia/cloudless-who` als Link hinzu.
2. Solange Who in der Beta ist, schalte für das Repository Vorabversionen ein und installiere es dann.
3. Starte Home Assistant neu.

**Home Assistant 2026.10 oder älter (HACS)**

1. Öffne in HACS oben rechts das Menü und wähle **Benutzerdefinierte Repositories**.
2. Füge `https://github.com/MadisonMedia/cloudless-who` mit dem Typ **Integration** hinzu.
3. Installiere **Cloudless Who** und starte Home Assistant neu.

Benötigt Home Assistant 2026.2 oder neuer.

## Einrichten

[![Öffne dein Home Assistant und richte Who ein.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=cloudless_who)

1. **Integration hinzufügen:** **Einstellungen → Geräte & Dienste → Integration hinzufügen → Cloudless Who**. Who legt für jede HA-Person mit Benutzer eine Person an. HA-Admins werden Who-Admins.
2. **Who-Seite öffnen** unter `/cloudless-who`: über **Cloudless** in den Einstellungen von Home Assistant, über das Zahnrad der Integration unter Geräte & Dienste oder über das Zahnrad in der Who-Karte. Mit den Reglern im Kopf der Seite schaltest du den Eintrag in den Einstellungen aus und einen in der Seitenleiste ein.
3. **Personen und PINs:** Personen ohne HA-Person anlegen, weitere HA-Benutzer verknüpfen, festlegen, wann eine Person ihre PIN braucht, und die PIN setzen, zurücksetzen oder entfernen. Jede Person kann ihre PIN auch selbst setzen und ändern, in der Personenliste oder auf der Karte. Die erste selbst gesetzte PIN gilt beim Wechsel zu ihr, solange ein Admin nichts anderes gewählt hat.
4. **Rechte:** Die Tabelle zeigt jede Person und jede angemeldete Funktion. Jede Zelle ist erlaubt, mit PIN oder gesperrt. Zellen, die vom Standard der Funktion abweichen, sind hervorgehoben. Who-Admins dürfen alles.
5. **Geräte** erscheinen, sobald sie ein Dashboard geöffnet haben. Gib ihnen einen Namen und richte sie ein.
6. **Räume:** Schalte die Bereiche ein, die eine Person haben sollen.

## Die Karte

```yaml
type: custom:cloudless-who-card
target: device        # device (die Person dieses Geräts) | room (die Person eines Raums)
area: kueche          # nur bei target: room
layout: row           # row (alle Personen nebeneinander) | compact (Bild und Name, Liste beim Tippen)
show_names: true
```

Das Bild oben rechts lässt sich pro Gerät abschalten, für alle im Reiter **Allgemein** oder mit `?who=off` in der Adresse.

## Für andere Bausteine

Ein Baustein trägt `cloudless_who` in `after_dependencies` ein, meldet seine Funktionen an und fragt Who, bevor er handelt:

```python
from custom_components.cloudless_who import api as who

# Geht auch, bevor Who eingerichtet ist.
who.async_register_functions(
    hass,
    "cloudless_mixtape",
    [
        {"key": "rate", "name": {"de": "Bewerten", "en": "Rate"}, "default": "allow"},
    ],
)

# Vor einer geschützten Aktion:
await who.async_require(hass, user_id, connection.refresh_token_id, "cloudless_mixtape.rate")
```

`async_require` löst `PinRequired` oder `Unauthorized` aus. Websocket-Befehle senden das als `cloudless_who_pin_required` und `cloudless_who_unauthorized`. Die Karte ruft dann `window.cloudlessWho.unlock()` auf und wiederholt die Aktion.

`async_subscribe(hass, listener)` ruft `listener` bei jeder Änderung auf und auch, wenn Who geladen oder entladen wird. Das funktioniert schon vor dem Einrichten von Who und übersteht ein Neuladen. `<cloudless-who-switcher shape="square">` bettet den Personenwechsel mit quadratischen Bildern ein. `persons(hass)` und `rooms(hass)` liefern die Personen und die Räume mit ihrer Person. Ohne Who arbeitet ein Baustein nur für den aktiven HA-Benutzer.

## Entitäten, Aktionen und Ereignisse

- `select.<bereich>_person` pro Raum, mit *Niemand* und den Personen.
- `cloudless_who.set_room_person` mit `area` und `person` (ID, Name oder `none`).
- `cloudless_who_person_switched` mit `device`, `device_name`, `from`, `to`, `user_id` und `reason` (`manual` oder `return`).
- `cloudless_who_room_changed` mit `area`, `from`, `to` und `source`.

## Entwicklung

```bash
pip install -r requirements_test.txt
pytest -q
ruff check .
ruff format --check .
```

In `tests/frontend/` liegen Testseiten, die Overlay, Karte und Who-Seite mit festen Daten zeigen. Liefere die Wurzel des Repositorys mit einem beliebigen lokalen Webserver aus und öffne sie, mit `?lang=en` oder `?theme=light`.

## Lizenz

MIT. Die Avatare stammen von [DiceBear](https://www.dicebear.com) und sind gemeinfrei (CC0 1.0). Die Schriften für die Kürzel stehen unter der SIL Open Font License, siehe `custom_components/cloudless_who/fonts/OFL.txt`.
