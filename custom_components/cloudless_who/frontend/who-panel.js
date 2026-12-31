// Who settings page: persons, rights, devices, rooms, log and general settings.

const S = await import(new URL(`./who-shared.js${new URL(import.meta.url).search}`, import.meta.url).href);
const { esc, fmt, svg, avatar, clone } = S;

const WS = "cloudless_who";
const TABS = ["persons", "rights", "devices", "rooms", "log", "general"];
const TAB_ICONS = { persons: "users", rights: "shield", devices: "tablet", rooms: "room", log: "list", general: "sliders" };
const LEVELS = ["allow", "pin", "deny"];
const LEVEL_ICONS = { allow: "check", pin: "lock", deny: "deny" };
const PIN_MODES = ["none", "login", "functions"];
const OVERLAYS = ["top_right", "bottom_right", "off"];
const VALID = ["action", "minutes", "switch"];
const LOG_KINDS = ["switch", "return", "pin_wrong", "locked", "unlock", "pin_set", "rights", "persons", "device", "room"];
const LOG_ICONS = {
  switch: "swap", return: "return", pin_wrong: "alert", locked: "lock", unlock: "unlock",
  pin_set: "key", rights: "shield", persons: "users", device: "tablet", room: "room",
};
const LOG_PAGE = 200;
const DOMAINS = { cloudless_who: "Who", cloudless_mixtape: "Mixtape", cloudless_maestro: "Maestro", cloudless_crescendo: "Crescendo", cloudless_biome: "Biome" };

const T = {
  de: {
    title: "Who",
    loading: "Who wird geladen …",
    notAdmin: "Die Who-Einstellungen sind nur für Administratoren.",
    notLoaded: "Cloudless Who ist nicht eingerichtet. Füge die Integration unter Geräte & Dienste hinzu.",
    needPin: "Für die Einstellungen ist die PIN von {name} nötig.",
    needPinAnon: "Für die Einstellungen ist die PIN der aktiven Person nötig.",
    enterPin: "PIN eingeben",
    denied: "Die aktive Person darf die Who-Einstellungen nicht öffnen. Wechsle zu einer Person mit diesem Recht.",
    choosePerson: "Person wechseln",
    loadError: "Die Einstellungen konnten nicht geladen werden.",
    retry: "Erneut versuchen",
    tabs: { persons: "Personen", rights: "Rechte", devices: "Geräte", rooms: "Räume", log: "Protokoll", general: "Allgemein" },
    personsIntro: "Personen tragen Rechte und PIN. Eine Person kann an eine HA-Person gebunden sein und mehrere HA-Benutzer haben.",
    newPerson: "Person anlegen",
    noPersons: "Noch keine Personen.",
    whoAdmin: "Who-Admin",
    pinModes: { none: "keine PIN", login: "PIN beim Wechsel", functions: "PIN bei Funktionen" },
    pinModeLabels: { none: "Keine", login: "Beim Wechsel", functions: "Bei Funktionen" },
    pinSet: "PIN gesetzt",
    pinMissing: "PIN fehlt",
    noHaPerson: "ohne HA-Person",
    noUsers: "kein HA-Benutzer",
    newBadge: "neu",
    editPerson: "Person bearbeiten",
    addPerson: "Neue Person",
    haPerson: "HA-Person",
    haPersonNone: "Keine – eigener Name",
    haPersonHelp: "Der Name kommt von der HA-Person.",
    linkedTo: "bei {name}",
    name: "Name",
    picture: "Bild",
    pictureHelp: "Ein hier gewähltes Bild bekommt auch die HA-Person. Entfernst du es, kommt ihr voriges Bild zurück.",
    haUsers: "HA-Benutzer",
    rhythm: "Rhythmus in Maestro", rhythmNone: "In Maestro zuordnen", rhythmHelp: "Räume dieser Person folgen diesem Rhythmus.", rhythmNoneHelp: "Zu dieser Person gehört noch kein Rhythmus.",
    haUsersHelp: "Wer sich mit einem dieser Benutzer anmeldet, ist zuerst diese Person. Ein Benutzer gehört zu höchstens einer Person.",
    userOf: "gehört zu {name}",
    adminUser: "HA-Admin",
    noHaUsers: "Keine HA-Benutzer gefunden.",
    pinMode: "PIN-Art",
    pinModeHelp: {
      none: "Die Person braucht nie eine PIN. Die Stufe PIN wirkt bei ihr wie erlaubt.",
      login: "Der Wechsel zu dieser Person verlangt die PIN. Die Stufe PIN wirkt bei ihr wie erlaubt.",
      functions: "Funktionen mit der Stufe PIN verlangen die PIN dieser Person.",
    },
    pinWarnAdmin: "Who-Admins brauchen für keine Funktion eine PIN. Nur die PIN beim Wechsel schützt davor, dass jemand anderes zu dieser Person wechselt.",
    adminToggle: "Who-Admin",
    adminHelp: "Darf alle Funktionen und die Who-Einstellungen. Für die Einstellungen braucht es zusätzlich ein HA-Admin-Konto.",
    pinTitle: "PIN",
    pinHas: "Eine PIN ist gesetzt.",
    pinNo: "Keine PIN gesetzt.",
    pinNew: "Neue PIN, 4 bis 8 Ziffern",
    pinSave: "PIN setzen",
    pinChange: "PIN ändern",
    pinRemove: "PIN entfernen",
    pinSaved: "PIN gespeichert.",
    pinRemoved: "PIN entfernt.",
    pinInvalid: "Die PIN muss 4 bis 8 Ziffern haben.",
    pinAfterSave: "Die PIN lässt sich setzen, sobald die Person gespeichert ist.",
    pinWarnFunctions: "Ohne PIN sind Funktionen mit der Stufe PIN für diese Person gesperrt.",
    pinWarnLogin: "Ohne PIN ist der Wechsel zu dieser Person frei.",
    deletePerson: "Person löschen",
    deleteConfirm: "„{name}“ löschen? Ihre Rechte gehen verloren, Geräte und Räume verlieren den Bezug. Das gilt erst nach dem Speichern.",
    cancel: "Abbrechen",
    apply: "Übernehmen",
    delete: "Löschen",
    close: "Schließen",
    save: "Speichern",
    saving: "Speichert …",
    saved: "Gespeichert",
    discard: "Verwerfen",
    unsaved: "Ungespeicherte Änderungen",
    saveError: "Speichern fehlgeschlagen: {msg}",
    nameMissing: "Jede Person braucht einen Namen.",
    rightsIntro: "Was jede Person in den Cloudless-Bausteinen darf. Hervorgehoben ist, was vom Standard der Funktion abweicht.",
    function: "Funktion",
    standard: "Standard: {level}",
    adminFn: "ohne Who nur HA-Admins",
    levels: { allow: "erlaubt", pin: "PIN", deny: "gesperrt" },
    always: "immer erlaubt",
    legendDeviation: "weicht vom Standard ab",
    legendPin: "Die Stufe PIN wirkt nur bei Personen mit „PIN bei Funktionen“.",
    noFunctions: "Noch keine Funktionen angemeldet.",
    noPersonsRights: "Lege zuerst Personen an.",
    devicesIntro: "Browser und Apps, die sich bei Who gemeldet haben. Who erkennt sie an der Anmeldung in HA.",
    noDevices: "Noch keine Geräte. Ein Gerät erscheint, sobald ein Browser eine Seite von HA mit Who öffnet.",
    thisDevice: "dieses Gerät",
    seen: "zuletzt {ago}",
    loginsOne: "1 Anmeldung",
    loginsMany: "{n} Anmeldungen",
    loginsNone: "abgemeldet",
    nobody: "Niemand",
    editDevice: "Gerät bearbeiten",
    selectable: "Wählbare Personen",
    selectableAll: "Alle Personen",
    selectableSome: "Auswahl",
    selectableNone: "Keine Person gewählt: Das Gerät zeigt keine Auswahl.",
    defaultPerson: "Standardperson",
    defaultHelp: "Gilt, wenn die aktive Person wegfällt.",
    none: "Keine",
    userPerson: "Person des Benutzers",
    pinValid: "Gültigkeit der PIN",
    asGeneral: "Wie allgemein ({value})",
    validModes: { action: "Nur diese Aktion", minutes: "Einige Minuten", switch: "Bis zum Personenwechsel" },
    minutes: "Minuten",
    minutesN: "{n} Minuten",
    elevate: "Über den HA-Benutzer hinaus",
    elevateHelp: "Eine Person darf mit PIN auch Funktionen nutzen, die sonst nur HA-Admins offenstehen, obwohl hier ein Benutzer ohne Admin-Rechte angemeldet ist.",
    on: "An",
    off: "Aus",
    overlay: "Overlay",
    overlayModes: { top_right: "Oben rechts", bottom_right: "Unten rechts", off: "Aus" },
    advanced: "Erweitert",
    mainPerson: "Hauptperson",
    mainHelp: "Nach einer Weile ohne Bedienung kehrt das Gerät zu ihr zurück. Ohne Hauptperson bleibt die zuletzt gewählte Person.",
    returnAfter: "Rücksprung nach",
    returnBadge: "zurück zu {name} nach {n} min",
    onlyBadge: "nur {names}",
    deleteDevice: "Gerät löschen",
    deleteDeviceConfirm: "„{name}“ löschen? Meldet sich der Browser wieder, legt Who das Gerät neu an.",
    deviceSaved: "Gerät gespeichert",
    deviceDeleted: "Gerät gelöscht",
    unknownUser: "unbekannter Benutzer",
    deviceNameMissing: "Das Gerät braucht einen Namen.",
    invalidMinutes: "Minuten müssen zwischen 1 und 1440 liegen.",
    invalidDays: "Tage müssen zwischen 7 und 3650 liegen.",
    savedPersonsOnly: "Neue Personen sind hier wählbar, sobald sie gespeichert sind.",
    roomsIntro: "Räume sind HA-Bereiche. Für jeden eingeschalteten Raum legt Who eine Auswahl-Entität mit der Person des Raums an.",
    noAreas: "In HA sind noch keine Bereiche angelegt.",
    since: "seit {time}",
    roomNew: "wird beim Speichern angelegt",
    roomOff: "kein Raum",
    logIntro: "Wechsel, PINs und Änderungen, die neuesten zuerst.",
    filterKind: "Art",
    filterPerson: "Person",
    all: "Alle",
    kinds: {
      switch: "Wechsel", return: "Rücksprung", pin_wrong: "Falsche PIN", locked: "Gesperrt", unlock: "Freigeschaltet",
      pin_set: "PIN", rights: "Rechte", persons: "Personen", device: "Gerät", room: "Raum",
    },
    logMore: "Mehr laden",
    logEmpty: "Keine Einträge.",
    logFilteredEmpty: "Keine passenden Einträge in den geladenen Einträgen.",
    logText: {
      switch: "{device}: {from} → {to}",
      return: "{device}: zurück zu {to}",
      pin_wrong: "Falsche PIN für {person}",
      locked: "{person} gesperrt bis {until}",
      unlock: "{person} freigeschaltet, {mode}",
      pin_own: "{person} hat die eigene PIN geändert",
      pin_admin: "PIN für {person} gesetzt",
      pin_removed: "PIN von {person} entfernt",
      rights: "Rechte geändert",
      picture: "Bild von {person} geändert",
      persons: "Personen geändert",
      persons_removed: "Personen geändert, entfernt: {names}",
      device_created: "{device} neu angemeldet",
      device_changed: "Einstellungen von {device} geändert",
      device_deleted: "{device} gelöscht",
      device_cleanup: "{device} aufgeräumt",
      room: "{area}: {from} → {to}",
    },
    logMode: { action: "eine Aktion", minutes: "einige Minuten", switch: "bis zum Wechsel" },
    byUser: "Benutzer {user}",
    automation: "Automation",
    removedPerson: "gelöschte Person",
    removedDevice: "gelöschtes Gerät",
    generalIntro: "Diese Einstellungen gelten für alle Geräte, die nichts Eigenes eingestellt haben.",
    pinValidHelp: "Wie lange eine Person nach der richtigen PIN freigeschaltet bleibt.",
    overlayHelp: "Das runde Bild der aktiven Person auf Dashboards.",
    cleanup: "Geräte aufräumen",
    cleanupHelp: "Geräte, die so lange nicht gesehen wurden, löscht Who.",
    days: "Tage",
    afterDays: "nach",
    exportTitle: "Export",
    exportHelp: "Personen, Rechte, Geräte, Räume und Einstellungen als JSON-Datei, ohne PINs und Anmeldungen.",
    exportBtn: "Exportieren",
    exported: "Export heruntergeladen",
  },
  en: {
    title: "Who",
    loading: "Loading Who …",
    notAdmin: "The Who settings are for administrators only.",
    notLoaded: "Cloudless Who is not set up. Add the integration under Devices & services.",
    needPin: "The settings need the PIN of {name}.",
    needPinAnon: "The settings need the PIN of the active person.",
    enterPin: "Enter PIN",
    denied: "The active person may not open the Who settings. Switch to a person with this right.",
    choosePerson: "Switch person",
    loadError: "The settings could not be loaded.",
    retry: "Try again",
    tabs: { persons: "Persons", rights: "Rights", devices: "Devices", rooms: "Rooms", log: "Log", general: "General" },
    personsIntro: "Persons carry rights and a PIN. A person can be linked to an HA person and have several HA users.",
    newPerson: "Add person",
    noPersons: "No persons yet.",
    whoAdmin: "Who admin",
    pinModes: { none: "no PIN", login: "PIN to switch", functions: "PIN for functions" },
    pinModeLabels: { none: "None", login: "To switch", functions: "For functions" },
    pinSet: "PIN set",
    pinMissing: "PIN missing",
    noHaPerson: "no HA person",
    noUsers: "no HA user",
    newBadge: "new",
    editPerson: "Edit person",
    addPerson: "New person",
    haPerson: "HA person",
    haPersonNone: "None – own name",
    haPersonHelp: "The name comes from the HA person.",
    linkedTo: "used by {name}",
    name: "Name",
    picture: "Picture",
    pictureHelp: "The HA person gets a picture chosen here, too. Removing it brings back their former one.",
    haUsers: "HA users",
    rhythm: "Rhythm in Maestro", rhythmNone: "Assign in Maestro", rhythmHelp: "Rooms of this person follow this rhythm.", rhythmNoneHelp: "No rhythm belongs to this person yet.",
    haUsersHelp: "Whoever signs in with one of these users is this person at first. A user belongs to one person at most.",
    userOf: "belongs to {name}",
    adminUser: "HA admin",
    noHaUsers: "No HA users found.",
    pinMode: "PIN mode",
    pinModeHelp: {
      none: "The person never needs a PIN. The PIN level counts as allowed for them.",
      login: "Switching to this person needs the PIN. The PIN level counts as allowed for them.",
      functions: "Functions with the PIN level need this person's PIN.",
    },
    pinWarnAdmin: "Who admins need no PIN for any function. Only the PIN when switching keeps others from switching to this person.",
    adminToggle: "Who admin",
    adminHelp: "May use all functions and the Who settings. The settings also need an HA admin account.",
    pinTitle: "PIN",
    pinHas: "A PIN is set.",
    pinNo: "No PIN set.",
    pinNew: "New PIN, 4 to 8 digits",
    pinSave: "Set PIN",
    pinChange: "Change PIN",
    pinRemove: "Remove PIN",
    pinSaved: "PIN saved.",
    pinRemoved: "PIN removed.",
    pinInvalid: "The PIN must have 4 to 8 digits.",
    pinAfterSave: "The PIN can be set once the person is saved.",
    pinWarnFunctions: "Without a PIN, functions with the PIN level are denied for this person.",
    pinWarnLogin: "Without a PIN, switching to this person is free.",
    deletePerson: "Delete person",
    deleteConfirm: "Delete “{name}”? Their rights are lost, devices and rooms lose the link. This takes effect when you save.",
    cancel: "Cancel",
    apply: "Apply",
    delete: "Delete",
    close: "Close",
    save: "Save",
    saving: "Saving …",
    saved: "Saved",
    discard: "Discard",
    unsaved: "Unsaved changes",
    saveError: "Saving failed: {msg}",
    nameMissing: "Every person needs a name.",
    rightsIntro: "What each person may do in the Cloudless building blocks. Highlighted is what differs from the function's default.",
    function: "Function",
    standard: "Default: {level}",
    adminFn: "without Who HA admins only",
    levels: { allow: "allowed", pin: "PIN", deny: "denied" },
    always: "always allowed",
    legendDeviation: "differs from the default",
    legendPin: "The PIN level only applies to persons with “PIN for functions”.",
    noFunctions: "No functions announced yet.",
    noPersonsRights: "Add persons first.",
    devicesIntro: "Browsers and apps that reported to Who. Who recognises them by their HA login.",
    noDevices: "No devices yet. A device appears as soon as a browser opens an HA page with Who.",
    thisDevice: "this device",
    seen: "last seen {ago}",
    loginsOne: "1 login",
    loginsMany: "{n} logins",
    loginsNone: "signed out",
    nobody: "Nobody",
    editDevice: "Edit device",
    selectable: "Selectable persons",
    selectableAll: "All persons",
    selectableSome: "Selection",
    selectableNone: "No person chosen: the device shows no choice.",
    defaultPerson: "Default person",
    defaultHelp: "Applies when the active person goes away.",
    none: "None",
    userPerson: "Person of the user",
    pinValid: "PIN validity",
    asGeneral: "As in general ({value})",
    validModes: { action: "This action only", minutes: "A few minutes", switch: "Until the next switch" },
    minutes: "Minutes",
    minutesN: "{n} minutes",
    elevate: "Beyond the HA user",
    elevateHelp: "With the PIN a person may also use functions that are otherwise for HA admins only, although a user without admin rights is signed in here.",
    on: "On",
    off: "Off",
    overlay: "Overlay",
    overlayModes: { top_right: "Top right", bottom_right: "Bottom right", off: "Off" },
    advanced: "Advanced",
    mainPerson: "Main person",
    mainHelp: "After a while without use the device returns to this person. Without a main person the last chosen person stays.",
    returnAfter: "Return after",
    returnBadge: "back to {name} after {n} min",
    onlyBadge: "only {names}",
    deleteDevice: "Delete device",
    deleteDeviceConfirm: "Delete “{name}”? If the browser reports again, Who creates the device anew.",
    deviceSaved: "Device saved",
    deviceDeleted: "Device deleted",
    unknownUser: "unknown user",
    deviceNameMissing: "The device needs a name.",
    invalidMinutes: "Minutes must be between 1 and 1440.",
    invalidDays: "Days must be between 7 and 3650.",
    savedPersonsOnly: "New persons can be chosen here once they are saved.",
    roomsIntro: "Rooms are HA areas. For every room turned on, Who creates a select entity with the person of the room.",
    noAreas: "There are no areas in HA yet.",
    since: "since {time}",
    roomNew: "created when you save",
    roomOff: "not a room",
    logIntro: "Switches, PINs and changes, newest first.",
    filterKind: "Kind",
    filterPerson: "Person",
    all: "All",
    kinds: {
      switch: "Switch", return: "Return", pin_wrong: "Wrong PIN", locked: "Locked", unlock: "Unlocked",
      pin_set: "PIN", rights: "Rights", persons: "Persons", device: "Device", room: "Room",
    },
    logMore: "Load more",
    logEmpty: "No entries.",
    logFilteredEmpty: "No matching entries among those loaded.",
    logText: {
      switch: "{device}: {from} → {to}",
      return: "{device}: back to {to}",
      pin_wrong: "Wrong PIN for {person}",
      locked: "{person} locked until {until}",
      unlock: "{person} unlocked, {mode}",
      pin_own: "{person} changed their own PIN",
      pin_admin: "PIN set for {person}",
      pin_removed: "PIN of {person} removed",
      rights: "Rights changed",
      picture: "Picture of {person} changed",
      persons: "Persons changed",
      persons_removed: "Persons changed, removed: {names}",
      device_created: "{device} signed in for the first time",
      device_changed: "Settings of {device} changed",
      device_deleted: "{device} deleted",
      device_cleanup: "{device} cleaned up",
      room: "{area}: {from} → {to}",
    },
    logMode: { action: "one action", minutes: "a few minutes", switch: "until the next switch" },
    byUser: "user {user}",
    automation: "automation",
    removedPerson: "deleted person",
    removedDevice: "deleted device",
    generalIntro: "These settings apply to all devices that have nothing of their own.",
    pinValidHelp: "How long a person stays unlocked after the right PIN.",
    overlayHelp: "The round picture of the active person on dashboards.",
    cleanup: "Clean up devices",
    cleanupHelp: "Who deletes devices that were not seen for this long.",
    days: "days",
    afterDays: "after",
    exportTitle: "Export",
    exportHelp: "Persons, rights, devices, rooms and settings as a JSON file, without PINs and logins.",
    exportBtn: "Export",
    exported: "Export downloaded",
  },
};

const CSS = `
:host {
  display: block; height: 100%; box-sizing: border-box;
  background: var(--primary-background-color, #f4f5f7);
  color: var(--primary-text-color, #15171c);
  font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, "Segoe UI", system-ui, sans-serif));
  -webkit-font-smoothing: antialiased;
  --w-card: var(--ha-card-background, var(--card-background-color, #fff));
  --w-line: var(--divider-color, rgba(0,0,0,.12));
  --w-soft: color-mix(in srgb, var(--w-line) 60%, transparent);
  --w-mut: var(--secondary-text-color, #5b6270);
  --w-accent: var(--primary-color, #03a9f4);
  --w-chip: color-mix(in srgb, var(--primary-text-color, #15171c) 6%, transparent);
  --w-sel: var(--primary-text-color, #15171c);
  --w-selink: var(--w-card);
  --w-shadow: 0 1px 2px rgba(16,24,40,.05), 0 8px 24px rgba(16,24,40,.05);
  --w-error: var(--error-color, #db4437);
  --w-ok: var(--success-color, #43a047);
  --w-warn: var(--warning-color, #ffa600);
  --w-dialog: var(--ha-dialog-surface-background, var(--mdc-theme-surface, var(--w-card)));
}
:host([dark]) { color-scheme: dark; --w-shadow: 0 1px 0 rgba(255,255,255,.04) inset, 0 10px 28px rgba(0,0,0,.3); }
* { box-sizing: border-box; }
button, input, select { font: inherit; color: inherit; }
button { cursor: pointer; }
input[type=checkbox], input[type=radio] { accent-color: var(--w-accent); width: 18px; height: 18px; margin: 0; flex: none; cursor: pointer; }
${S.AVATAR_CSS}
.root { display: flex; flex-direction: column; height: 100%; }
.toolbar { display: flex; align-items: center; gap: 4px; height: var(--header-height, 56px); padding: 0 12px; flex: none;
  background: var(--app-header-background-color, var(--primary-background-color));
  color: var(--app-header-text-color, var(--primary-text-color));
  border-bottom: var(--app-header-border-bottom, 1px solid var(--w-line)); }
.toolbar .title { font-size: 20px; font-weight: 400; margin-left: 8px; flex: 1; }
.menu-fallback { width: 44px; height: 44px; border-radius: 50%; border: 0; background: transparent; display: flex; align-items: center; justify-content: center; }
.scroller { flex: 1; overflow-y: auto; position: relative; }
.wrap { max-width: 1120px; margin: 0 auto; padding: 24px 28px 140px; display: flex; flex-direction: column; gap: 22px; }
:host([narrow]) .wrap { padding: 16px 12px 160px; gap: 16px; }
.tabs { display: inline-flex; gap: 4px; padding: 4px; border-radius: 16px; background: var(--w-chip); align-self: flex-start; max-width: 100%; overflow-x: auto; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab { height: 40px; border: 0; border-radius: 12px; background: transparent; padding: 0 16px 0 12px; font-size: 14px; font-weight: 500; color: var(--w-mut);
  white-space: nowrap; display: inline-flex; align-items: center; gap: 8px; }
.tab:hover { color: var(--primary-text-color); }
.tab.sel { background: var(--w-card); color: var(--primary-text-color); box-shadow: 0 1px 2px rgba(0,0,0,.08), 0 4px 12px rgba(0,0,0,.06); }
:host([narrow]) .tabs { align-self: stretch; }
:host([narrow]) .tab { padding: 0 12px; }
:host([narrow]) .tab svg { display: none; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.head h2 { margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.01em; }
.head p { margin: 4px 0 0; font-size: 14px; color: var(--w-mut); max-width: 680px; line-height: 1.5; }
.btn { height: 40px; border-radius: 12px; border: 1px solid var(--w-line); background: var(--w-card); padding: 0 16px; display: inline-flex; align-items: center;
  justify-content: center; gap: 8px; font-size: 14px; font-weight: 500; white-space: nowrap; }
.btn:hover { border-color: color-mix(in srgb, var(--primary-text-color) 25%, transparent); }
.btn.primary { background: var(--w-sel); color: var(--w-selink); border-color: transparent; }
.btn.accent { background: var(--w-accent); color: var(--text-primary-color, #fff); border-color: transparent; }
.btn.ghost { background: transparent; border-color: transparent; }
.btn.ghost:hover { background: var(--w-chip); }
.btn.danger { color: var(--w-error); }
.btn.small { height: 34px; padding: 0 12px; font-size: 13px; border-radius: 10px; }
.btn:disabled { opacity: .45; cursor: default; }
.card { background: var(--w-card); border-radius: 18px; box-shadow: var(--w-shadow); border: 1px solid var(--w-soft); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; }
.ptile { text-align: left; padding: 16px; display: flex; gap: 14px; align-items: flex-start; border-radius: 18px; background: var(--w-card);
  border: 1px solid var(--w-soft); box-shadow: var(--w-shadow); transition: transform .12s, border-color .12s; width: 100%; }
.ptile:hover { border-color: color-mix(in srgb, var(--primary-text-color) 22%, transparent); transform: translateY(-1px); }
.pinfo { min-width: 0; display: flex; flex-direction: column; gap: 3px; flex: 1; }
.pname { font-size: 17px; font-weight: 500; line-height: 1.25; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pmeta { font-size: 12.5px; color: var(--w-mut); line-height: 1.45; overflow-wrap: anywhere; }
.badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.badge { display: inline-flex; align-items: center; gap: 5px; min-height: 24px; padding: 3px 9px; border-radius: 12px; background: var(--w-chip);
  font-size: 12px; line-height: 1.35; color: var(--primary-text-color); max-width: 100%; font-weight: 400; }
.badge svg { flex: none; opacity: .75; }
.badge.accent { background: color-mix(in srgb, var(--w-accent) 15%, transparent); }
.badge.warn { background: color-mix(in srgb, var(--w-warn) 18%, transparent); }
.badge.new { background: color-mix(in srgb, var(--w-accent) 15%, transparent); font-size: 11px; min-height: 20px; padding: 2px 8px; }
.empty { padding: 26px; text-align: center; color: var(--w-mut); font-size: 14px; border: 1px dashed var(--w-line); border-radius: 16px; }
.hint { display: flex; gap: 10px; align-items: flex-start; font-size: 13px; color: var(--w-mut); line-height: 1.5; }
.hint svg { flex: none; margin-top: 1px; }
.hint.warn { color: var(--primary-text-color); background: color-mix(in srgb, var(--w-warn) 14%, transparent); padding: 10px 12px; border-radius: 12px; }
.banner { display: flex; gap: 10px; align-items: center; padding: 12px 16px; border-radius: 14px; background: color-mix(in srgb, var(--w-error) 14%, transparent); font-size: 14px; }
.banner .x { margin-left: auto; }
.center { padding: 64px 20px; text-align: center; color: var(--w-mut); display: flex; flex-direction: column; gap: 16px; align-items: center; line-height: 1.5; }
.center .big { width: 64px; height: 64px; border-radius: 50%; background: var(--w-chip); display: flex; align-items: center; justify-content: center; color: var(--w-mut); }
.input, select.input { height: 42px; border-radius: 12px; border: 1px solid var(--w-line); background: transparent; padding: 0 12px; font-size: 14px; width: 100%; min-width: 0; outline: none; }
.input:focus { border-color: var(--w-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--w-accent) 22%, transparent); }
.input:disabled { opacity: .6; }
.input.num { width: 96px; text-align: right; font-variant-numeric: tabular-nums; }
.input.pin { letter-spacing: .3em; font-variant-numeric: tabular-nums; }
.input.pin:placeholder-shown { letter-spacing: normal; }
select.input { appearance: none; padding-right: 34px; background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
  background-position: calc(100% - 18px) 55%, calc(100% - 13px) 55%; background-size: 5px 5px; background-repeat: no-repeat; }
select.input option { background: var(--w-card); color: var(--primary-text-color); }
.label { font-size: 12.5px; color: var(--w-mut); margin-bottom: 6px; display: block; font-weight: 500; }
.help { font-size: 12.5px; color: var(--w-mut); line-height: 1.45; margin-top: 6px; }
.field { display: flex; flex-direction: column; }
.inline { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
:host([narrow]) .two { grid-template-columns: minmax(0, 1fr); }
.seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; border: 1px solid var(--w-line); border-radius: 12px; overflow: hidden; }
.seg button { min-height: 40px; border: 0; background: transparent; font-size: 13.5px; font-weight: 500; padding: 4px 8px; line-height: 1.2; }
.seg button + button { border-left: 1px solid var(--w-line); }
.seg button.sel { background: var(--w-sel); color: var(--w-selink); }
.checks { display: flex; flex-direction: column; border: 1px solid var(--w-line); border-radius: 12px; overflow: hidden; }
.chk { display: flex; align-items: center; gap: 12px; padding: 10px 12px; font-size: 14px; cursor: pointer; }
.chk + .chk { border-top: 1px solid var(--w-soft); }
.chk.off { opacity: .5; cursor: default; }
.chk .ct { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.chk small { font-size: 12px; color: var(--w-mut); }
.chk .tag { font-size: 11px; padding: 2px 7px; border-radius: 8px; background: var(--w-chip); color: var(--w-mut); }
.toggle { display: flex; gap: 14px; align-items: flex-start; }
.toggle .tt { flex: 1; display: flex; flex-direction: column; gap: 3px; }
.toggle .ttitle { font-size: 15px; }
.switch { position: relative; width: 46px; height: 28px; flex: none; margin-top: 2px; }
.switch input { opacity: 0; width: 100%; height: 100%; margin: 0; position: absolute; inset: 0; cursor: pointer; z-index: 1; }
.switch span { position: absolute; inset: 0; border-radius: 14px; background: var(--w-chip); border: 1px solid var(--w-line); transition: background .15s; }
.switch span::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--w-mut); transition: transform .15s, background .15s; }
.switch input:checked + span { background: var(--w-accent); border-color: transparent; }
.switch input:checked + span::after { transform: translateX(18px); background: #fff; }
.switch input:focus-visible + span { box-shadow: 0 0 0 3px color-mix(in srgb, var(--w-accent) 30%, transparent); }
/* rights */
.tablewrap { overflow-x: auto; }
table.rights { border-collapse: separate; border-spacing: 0; width: 100%; font-size: 14px; }
.rights th, .rights td { padding: 10px 12px; border-bottom: 1px solid var(--w-soft); text-align: center; vertical-align: middle; }
.rights th { font-weight: 500; position: sticky; top: 0; background: var(--w-card); z-index: 1; }
.rights .fn { text-align: left; position: sticky; left: 0; background: var(--w-card); z-index: 2; min-width: 210px; }
.rights th.fn { z-index: 3; font-size: 12.5px; color: var(--w-mut); font-weight: 500; }
.rights tr:last-child td { border-bottom: 0; }
.rights .grp td { text-align: left; font-size: 12px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--w-mut);
  background: color-mix(in srgb, var(--primary-text-color) 3%, var(--w-card)); padding: 8px 12px; }
.rights .grp td.fn { background: color-mix(in srgb, var(--primary-text-color) 3%, var(--w-card)); }
.ph { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 112px; }
:host([narrow]) .rights .fn { min-width: 150px; max-width: 170px; }
:host([narrow]) .rights th, :host([narrow]) .rights td { padding: 8px; }
:host([narrow]) .ph { min-width: 96px; }
.ph .pn { font-size: 13.5px; font-weight: 500; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ph small { font-size: 11px; color: var(--w-mut); font-weight: 400; }
.fname { font-weight: 500; }
.fmeta { font-size: 12px; color: var(--w-mut); margin-top: 2px; display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.fmeta .key { font-family: var(--code-font-family, ui-monospace, monospace); font-size: 11px; }
td.cell { position: relative; }
td.cell.dev { background: color-mix(in srgb, var(--w-accent) 9%, transparent); }
td.cell.dev::after { content: ""; position: absolute; top: 8px; right: 8px; width: 6px; height: 6px; border-radius: 50%; background: var(--w-accent); }
.tri { display: inline-flex; gap: 2px; padding: 2px; border-radius: 12px; background: var(--w-chip); }
.tri button { width: 32px; height: 30px; border: 0; border-radius: 10px; background: transparent; display: flex; align-items: center; justify-content: center;
  color: color-mix(in srgb, var(--w-mut) 70%, transparent); transition: background .12s, color .12s; }
.tri button:hover { color: var(--primary-text-color); }
.tri button.sel.allow { background: color-mix(in srgb, var(--w-ok) 20%, var(--w-card)); color: var(--w-ok); }
.tri button.sel.pin { background: color-mix(in srgb, var(--w-warn) 24%, var(--w-card)); color: color-mix(in srgb, var(--w-warn) 75%, var(--primary-text-color)); }
.tri button.sel.deny { background: color-mix(in srgb, var(--w-error) 18%, var(--w-card)); color: var(--w-error); }
.always { display: inline-flex; gap: 5px; align-items: center; font-size: 12px; color: var(--w-mut); padding: 6px 10px; border-radius: 10px; background: var(--w-chip); white-space: nowrap; }
.legend { display: flex; gap: 16px; flex-wrap: wrap; font-size: 12.5px; color: var(--w-mut); align-items: center; }
.legend .li { display: inline-flex; gap: 6px; align-items: center; }
.legend .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--w-accent); }
.legend .sw { width: 22px; height: 20px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; }
.legend .sw.allow { background: color-mix(in srgb, var(--w-ok) 20%, var(--w-card)); color: var(--w-ok); }
.legend .sw.pin { background: color-mix(in srgb, var(--w-warn) 24%, var(--w-card)); color: color-mix(in srgb, var(--w-warn) 75%, var(--primary-text-color)); }
.legend .sw.deny { background: color-mix(in srgb, var(--w-error) 18%, var(--w-card)); color: var(--w-error); }
/* lists */
.list { display: flex; flex-direction: column; overflow: hidden; }
.row { display: flex; align-items: center; gap: 14px; padding: 14px 18px; text-align: left; border: 0; background: transparent; width: 100%; }
.row + .row { border-top: 1px solid var(--w-soft); }
button.row:hover { background: color-mix(in srgb, var(--primary-text-color) 3%, transparent); }
.row .ric { width: 42px; height: 42px; border-radius: 14px; background: var(--w-chip); display: flex; align-items: center; justify-content: center; flex: none; color: var(--w-mut); }
.row .rinfo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.row .rname { font-size: 15px; font-weight: 500; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.row .rmeta { font-size: 12.5px; color: var(--w-mut); }
.row .rside { display: flex; align-items: center; gap: 10px; flex: none; font-size: 14px; }
.row .rside .muted { color: var(--w-mut); font-size: 13px; }
.row .chev { color: var(--w-mut); display: flex; flex: none; }
.tag { font-size: 11px; font-weight: 500; padding: 2px 8px; border-radius: 8px; background: color-mix(in srgb, var(--w-accent) 15%, transparent); color: var(--primary-text-color); }
:host([narrow]) .row { flex-wrap: wrap; padding: 12px 14px; }
:host([narrow]) .row .rside.person { order: 3; width: 100%; padding-left: 56px; }
:host([narrow]) .row .chev { display: none; }
.lrow { display: grid; grid-template-columns: 112px 34px minmax(0, 1fr); gap: 12px; align-items: start; padding: 11px 18px; font-size: 14px; }
.lrow + .lrow { border-top: 1px solid var(--w-soft); }
.lrow .lt { color: var(--w-mut); font-size: 12.5px; font-variant-numeric: tabular-nums; padding-top: 6px; }
.lrow .lk { width: 30px; height: 30px; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: var(--w-chip); color: var(--w-mut); }
.lrow .lk.bad { background: color-mix(in srgb, var(--w-error) 14%, transparent); color: var(--w-error); }
.lrow .lk.good { background: color-mix(in srgb, var(--w-accent) 14%, transparent); color: var(--w-accent); }
.lrow .lx { display: flex; flex-direction: column; gap: 1px; padding-top: 5px; line-height: 1.4; }
.lrow .lx b { font-weight: 500; }
.lrow .lx small { color: var(--w-mut); font-size: 12px; }
:host([narrow]) .lrow { grid-template-columns: 34px minmax(0, 1fr); padding: 10px 14px; }
:host([narrow]) .lrow .lt { grid-column: 2; grid-row: 2; padding-top: 0; }
:host([narrow]) .lrow .lk { grid-row: 1 / 3; }
.filters { display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; }
.filters .field { width: 200px; }
:host([narrow]) .filters .field { flex: 1 1 140px; width: auto; }
.more { display: flex; justify-content: center; padding: 14px; border-top: 1px solid var(--w-soft); }
.srow { display: flex; gap: 18px; align-items: center; padding: 18px 20px; }
.srow + .srow { border-top: 1px solid var(--w-soft); }
.srow .st { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.srow .stitle { font-size: 15px; }
.srow .shelp { font-size: 12.5px; color: var(--w-mut); line-height: 1.45; }
.srow .sc { flex: none; display: flex; gap: 8px; align-items: center; }
.srow .sc select.input { width: 230px; }
:host([narrow]) .srow { flex-wrap: wrap; padding: 16px; }
:host([narrow]) .srow .sc { width: 100%; }
:host([narrow]) .srow .sc select.input { flex: 1; width: auto; }
:host([narrow]) .srow .sc.sw { width: auto; }
/* dialogs */
.overlay { position: fixed; inset: 0; background: rgba(8,10,14,.5); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 10; animation: fade .15s ease-out; }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
.dialog { width: min(600px, 100%); max-height: min(90vh, 920px); background: var(--w-dialog); color: var(--primary-text-color); border-radius: 26px; display: flex; flex-direction: column;
  box-shadow: 0 24px 70px rgba(0,0,0,.35); overflow: hidden; }
.dialog.small { width: min(440px, 100%); }
:host([narrow]) .overlay { align-items: flex-end; padding: 0; }
:host([narrow]) .dialog { width: 100%; max-height: 94vh; border-radius: 26px 26px 0 0; }
.dhead { padding: 22px 24px 12px; display: flex; align-items: center; gap: 14px; }
.dhead h3 { margin: 0; font-size: 21px; font-weight: 400; flex: 1; min-width: 0; }
.dhead .sub { font-size: 12.5px; color: var(--w-mut); margin-top: 2px; }
.dbody { padding: 6px 24px 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 20px; }
.dbody p { margin: 0; line-height: 1.5; }
.dfoot { padding: 14px 24px 20px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; border-top: 1px solid var(--w-soft); }
.dfoot .spacer { flex: 1; }
:host([narrow]) .dfoot { padding: 12px 16px 18px; gap: 4px; }
:host([narrow]) .dfoot .btn { padding: 0 12px; }
.sect { display: flex; flex-direction: column; gap: 10px; padding-top: 16px; border-top: 1px solid var(--w-soft); }
.sect h4 { margin: 0; font-size: 14px; font-weight: 500; }
.pinbox { display: flex; flex-direction: column; gap: 10px; }
.pinrow { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.pinrow .input { flex: 1 1 160px; width: auto; }
.okmsg { color: var(--w-ok); font-size: 13px; }
.errmsg { color: var(--w-error); font-size: 13px; }
details.adv { border: 1px solid var(--w-line); border-radius: 14px; padding: 0 14px; }
details.adv summary { cursor: pointer; padding: 12px 0; font-size: 14px; font-weight: 500; list-style: none; display: flex; align-items: center; gap: 8px; }
details.adv summary::-webkit-details-marker { display: none; }
details.adv summary svg { transition: transform .15s; color: var(--w-mut); }
details.adv[open] summary svg { transform: rotate(90deg); }
details.adv .advbody { display: flex; flex-direction: column; gap: 14px; padding: 2px 0 16px; }
.savebar { position: fixed; right: 24px; bottom: 24px; z-index: 5; display: flex; align-items: center; gap: 10px; padding: 10px 10px 10px 18px; border-radius: 18px;
  background: var(--w-dialog); box-shadow: 0 14px 40px rgba(0,0,0,.28); border: 1px solid var(--w-line); animation: rise .2s ease-out; }
@keyframes rise { from { transform: translateY(12px); opacity: 0; } to { transform: none; opacity: 1; } }
.savebar .stxt { font-size: 14px; color: var(--w-mut); margin-right: 6px; display: flex; gap: 8px; align-items: center; }
.savebar .stxt i { width: 8px; height: 8px; border-radius: 50%; background: var(--w-warn); }
:host([narrow]) .savebar { left: 12px; right: 12px; bottom: 12px; }
:host([narrow]) .savebar .stxt { flex: 1; }
.toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); background: #323232; color: #f1f1f1; padding: 12px 18px; border-radius: 12px;
  font-size: 14px; z-index: 6; display: flex; gap: 8px; align-items: center; box-shadow: 0 10px 30px rgba(0,0,0,.3); }
`;

const blankPerson = (id) => ({ id, name: "", ha_person: null, users: [], admin: false, pin_mode: "none", picture: null, has_pin: false, isNew: true });
const PERSON_FIELDS = ["id", "name", "ha_person", "users", "admin", "pin_mode", "picture", "has_pin"];
const pickPerson = (p) => Object.fromEntries(PERSON_FIELDS.map((k) => [k, clone(p[k])]));
const domainLabel = (d) => DOMAINS[d] || String(d || "").replace(/^cloudless_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const intIn = (value, lo, hi) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : null;
};

class WhoPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    S.hideBrokenImages(this.shadowRoot);
    this._hass = null;
    this._narrow = false;
    this.config = null;
    this.draft = null;
    this.devices = [];
    this.dirty = false;
    this.tab = "persons";
    this.dlg = null;
    this.error = null;
    this.loadState = "idle";
    this.loadError = null;
    this.saving = false;
    this.toastText = null;
    this.log = { entries: [], loading: false, end: false, loaded: false, kind: "", person: "" };
    this._bound = false;
  }

  set hass(hass) {
    const first = !this._hass;
    const prev = this._hass;
    this._hass = hass;
    this.toggleAttribute("dark", !!hass?.themes?.darkMode);
    if (first) {
      this._bind();
      this._load();
      return;
    }
    if (S.lang(prev) !== S.lang(hass)) this._render();
    this._syncMenu();
  }

  get hass() {
    return this._hass;
  }

  set narrow(value) {
    this._narrow = !!value;
    this.toggleAttribute("narrow", this._narrow);
    this._syncMenu();
  }

  get narrow() {
    return this._narrow;
  }

  set route(value) {
    this._route = value;
  }

  set panel(value) {
    this._panel = value;
    // The header that all Cloudless pages share.
    const hub = value?.config?.cloudless?.hub;
    if (hub && !customElements.get("cloudless-bar")) import(hub).then(() => this._hass && this._render(), () => {});
  }

  get t() {
    return T[S.lang(this._hass)];
  }

  connectedCallback() {
    this.openAt(new URLSearchParams(window.location.search));
  }

  /** Show what the address asks for: `tab`, and `person` for the dialog of a person. */
  openAt(q) {
    if (TABS.includes(q.get("tab"))) this.tab = q.get("tab");
    this._wanted = q.get("person");
    this._openWanted();
    if (this._hass) this._render();
  }

  _openWanted() {
    if (!this._wanted || !this.draft) return;
    const id = this._wanted;
    this._wanted = null;
    if (!this.draft.persons.some((p) => p.id === id)) return;
    this.tab = "persons";
    this._act("edit-person", { id });
  }

  /** The rhythm of a person in Maestro, if Maestro is there. */
  async _loadRhythms() {
    if (!this._hass.panels?.["cloudless-maestro"]) return;
    try {
      this.rhythms = await this._hass.callWS({ type: "cloudless_maestro/rhythms" });
    } catch (_err) {
      this.rhythms = null;
    }
    if (this.dlg?.type === "person") this._render();
  }

  _rhythmField(p) {
    if (!this.rhythms || !window.cloudlessHub) return "";
    const t = this.t;
    const rhythm = this.rhythms.find((r) => r.person === p.id);
    return `<div class="field"><span class="label">${esc(t.rhythm)}</span><div class="inline"><button class="btn" data-act="open-maestro" data-id="${esc(rhythm?.id || "")}">${esc(rhythm ? rhythm.name : t.rhythmNone)}</button></div>
      <span class="help">${esc(rhythm ? t.rhythmHelp : t.rhythmNoneHelp)}</span></div>`;
  }

  _bind() {
    if (this._bound) return;
    this._bound = true;
    const root = this.shadowRoot;
    root.addEventListener("click", (ev) => {
      const el = ev.target.closest("[data-act]");
      if (!el || el.disabled) return;
      if (el.dataset.act === "overlay" && ev.target !== el) return;
      if (el.tagName !== "INPUT" && el.tagName !== "SUMMARY") ev.preventDefault();
      this._act(el.dataset.act, el.dataset, el);
    });
    root.addEventListener("input", (ev) => this._field(ev.target, false));
    root.addEventListener("change", (ev) => this._field(ev.target, true));
    root.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && this.dlg) {
        ev.stopPropagation();
        this._closeDialog();
      } else if (ev.key === "Enter" && ev.target?.dataset?.f === "dlg.newpin") {
        ev.preventDefault();
        this._setPin(false);
      }
    });
  }

  // ---- data ----------------------------------------------------------------------------------

  /** A websocket call; asks for the PIN once if Who wants it, then tries again. */
  async _ws(msg) {
    try {
      return await this._hass.callWS(msg);
    } catch (err) {
      const e = S.whoError(err);
      if (e.code === "pin_required" && window.cloudlessWho && (await window.cloudlessWho.unlock())) return this._hass.callWS(msg);
      throw err;
    }
  }

  async _load() {
    if (!this._hass) return;
    if (this._hass.user && this._hass.user.is_admin === false) {
      this.loadState = "forbidden";
      this._render();
      return;
    }
    this.loadState = "loading";
    this._render();
    try {
      const [config, devices] = await Promise.all([this._hass.callWS({ type: `${WS}/config` }), this._hass.callWS({ type: `${WS}/devices` })]);
      this._setConfig(config);
      this.devices = devices || [];
      this.loadState = "ready";
      this._openWanted();
      this.log = { ...this.log, entries: [], loaded: false, end: false };
      if (this.tab === "log") this._loadLog(true);
    } catch (err) {
      const e = S.whoError(err);
      this.loadError = e;
      this.loadState = { pin_required: "pin", unauthorized: "denied", not_loaded: "notloaded" }[e.code] || "error";
    }
    this._render();
  }

  _setConfig(config) {
    this.config = config;
    this.draft = {
      persons: (config.persons || []).map(pickPerson),
      rights: clone(config.rights || {}),
      rooms: (config.rooms || []).map((r) => r.area),
      settings: { sidebar: false, pin_valid: { mode: "minutes", minutes: 5 }, overlay: "top_right", elevate: false, device_cleanup_days: 180, ...clone(config.settings || {}) },
    };
    this.dirty = false;
  }

  async _loadLog(reset) {
    if (this.log.loading) return;
    if (reset) this.log = { ...this.log, entries: [], end: false };
    this.log.loading = true;
    this._render();
    try {
      const last = this.log.entries[this.log.entries.length - 1];
      const page = await this._ws({ type: `${WS}/log`, limit: LOG_PAGE, ...(last && !reset ? { before: last.n } : {}) });
      this.log.entries = [...this.log.entries, ...(page || [])];
      this.log.end = (page || []).length < LOG_PAGE;
      this.log.loaded = true;
    } catch (err) {
      this.error = S.errorText(this._hass, err);
    }
    this.log.loading = false;
    this._render();
  }

  // ---- lookups -------------------------------------------------------------------------------

  _haPerson(entity) {
    return (this.config?.ha_persons || []).find((h) => h.entity_id === entity) || null;
  }

  _pName(p) {
    if (!p) return "";
    if (p.ha_person) return this._haPerson(p.ha_person)?.name || p.name || p.ha_person;
    return p.name;
  }

  _pPic(p) {
    if (!p) return null;
    if (p.picture) return p.picture;
    // Until it is saved, the HA person still shows the picture just removed.
    const saved = (this.config?.persons || []).find((s) => s.id === p.id);
    if (saved && "former_picture" in saved && saved.ha_person === p.ha_person) return saved.former_picture;
    return this._haPerson(p.ha_person)?.picture || null;
  }

  _pub(p) {
    return p ? { id: p.id, name: this._pName(p), picture: this._pPic(p) } : null;
  }

  _person(id) {
    return this.draft?.persons.find((p) => p.id === id) || (this.config?.persons || []).find((p) => p.id === id) || null;
  }

  _personLabel(id) {
    if (!id) return this.t.nobody;
    const p = this._person(id);
    return p ? this._pName(p) : this.t.removedPerson;
  }

  _userName(id) {
    return (this.config?.users || []).find((u) => u.id === id)?.name || null;
  }

  _areaName(id) {
    return (this.config?.areas || []).find((a) => a.area_id === id)?.name || id;
  }

  _deviceName(id) {
    return this.devices.find((d) => d.id === id)?.name || this.t.removedDevice;
  }

  _fnName(fn) {
    const n = fn.name || {};
    return n[S.lang(this._hass)] || n.en || Object.values(n)[0] || fn.key;
  }

  _savedPersons() {
    return (this.config?.persons || []).map((p) => this._pub(p)).sort((a, b) => a.name.localeCompare(b.name));
  }

  _validText() {
    const t = this.t;
    const pv = this.draft?.settings?.pin_valid || { mode: "minutes", minutes: 5 };
    return pv.mode === "minutes" ? fmt(t.minutesN, { n: pv.minutes }) : t.validModes[pv.mode];
  }

  // ---- actions -------------------------------------------------------------------------------

  _change() {
    const was = this.dirty;
    this.dirty = true;
    this.error = null;
    if (!was) this._render();
  }

  _act(act, ds) {
    const t = this.t;
    const d = this.dlg;
    switch (act) {
      case "retry":
        this._load();
        break;
      case "pin-unlock":
        (window.cloudlessWho ? window.cloudlessWho.unlock() : Promise.resolve(false)).then((ok) => ok && this._load());
        break;
      case "choose-person":
        if (window.cloudlessWho) window.cloudlessWho.choose(this.shadowRoot.querySelector("[data-act=choose-person]")).then(() => setTimeout(() => this._load(), 300));
        break;
      case "menu":
        this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
        break;
      case "tab":
        this.tab = ds.tab;
        this.error = null;
        if (this.tab === "log" && !this.log.loaded) this._loadLog(true);
        this._render();
        this.shadowRoot.querySelector(".scroller")?.scrollTo(0, 0);
        break;
      case "dismiss":
        this.error = null;
        this._render();
        break;
      case "overlay":
        this._closeDialog();
        break;
      case "close":
        this._closeDialog();
        break;
      case "new-person":
        this.dlg = { type: "person", data: blankPerson(S.newPersonId()), isNew: true, newPin: "", pinMsg: null };
        this._render();
        this._focus("[data-f='dlg.name']");
        break;
      case "edit-person": {
        const p = this.draft.persons.find((x) => x.id === ds.id);
        if (p) this.dlg = { type: "person", data: clone(p), isNew: false, newPin: "", pinMsg: null };
        this._render();
        this._loadRhythms();
        break;
      }
      case "open-maestro":
        window.cloudlessHub.open("cloudless-maestro", ds.id ? `rhythm=${encodeURIComponent(ds.id)}` : "", this);
        break;
      case "dlg-pinmode":
        d.data.pin_mode = ds.v;
        this._render();
        break;
      case "apply-person":
        this._applyPerson();
        break;
      case "delete-person":
        this.dlg = {
          type: "confirm",
          text: fmt(t.deleteConfirm, { name: this._pName(d.data) || "?" }),
          ok: t.delete,
          back: d,
          run: () => {
            this.draft.persons = this.draft.persons.filter((p) => p.id !== d.data.id);
            delete this.draft.rights[d.data.id];
            this.dlg = null;
            this._change();
            this._render();
          },
        };
        this._render();
        break;
      case "confirm-ok":
        d.run();
        break;
      case "picture": {
        const d = this.dlg;
        S.pickPicture({
          hass: this._hass,
          name: this._pName(d.data),
          current: d.data.picture,
          removable: !!d.data.picture,
          submit: (picture) => {
            d.data.picture = picture;
            this._render();
          },
        });
        break;
      }
      case "pin-set":
        this._setPin(false);
        break;
      case "pin-remove":
        this._setPin(true);
        break;
      case "level":
        this._setLevel(ds.p, ds.k, ds.l);
        break;
      case "edit-device":
        this._openDevice(ds.id);
        break;
      case "dev-mode":
        d.data.persons = ds.v === "all" ? null : d.data.persons || this._savedPersons().map((p) => p.id);
        this._render();
        break;
      case "save-device":
        this._saveDevice();
        break;
      case "delete-device":
        this.dlg = {
          type: "confirm",
          text: fmt(t.deleteDeviceConfirm, { name: d.data.name }),
          ok: t.delete,
          back: d,
          run: () => this._deleteDevice(d.id),
        };
        this._render();
        break;
      case "log-more":
        this._loadLog(false);
        break;
      case "export":
        this._export();
        break;
      case "save":
        this._save();
        break;
      case "discard":
        this._setConfig(this.config);
        this.error = null;
        this._render();
        break;
      default:
        break;
    }
  }

  _closeDialog() {
    if (!this.dlg) return;
    this.dlg = this.dlg.type === "confirm" && this.dlg.back ? this.dlg.back : null;
    this._render();
  }

  _focus(selector) {
    setTimeout(() => this.shadowRoot.querySelector(selector)?.focus(), 30);
  }

  _field(el, committed) {
    const f = el?.dataset?.f;
    if (!f) return;
    const d = this.dlg;
    const s = this.draft?.settings;
    const v = el.type === "checkbox" ? el.checked : el.value;
    switch (f) {
      // person dialog
      case "dlg.name":
        d.data.name = v;
        break;
      case "dlg.ha_person":
        if (!committed) return;
        d.data.ha_person = v || null;
        if (v) {
          const h = this._haPerson(v);
          if (h) {
            d.data.name = h.name;
            const owner = this._userOwner(h.user_id, d.data.id);
            if (h.user_id && !owner && !d.data.users.includes(h.user_id)) d.data.users = [...d.data.users, h.user_id];
          }
        }
        this._render();
        break;
      case "dlg.user":
        if (!committed) return;
        d.data.users = v ? [...new Set([...d.data.users, el.dataset.id])] : d.data.users.filter((u) => u !== el.dataset.id);
        break;
      case "dlg.admin":
        if (!committed) return;
        d.data.admin = !!v;
        this._render();
        break;
      case "dlg.newpin":
        d.newPin = v.replace(/\D/g, "").slice(0, 8);
        if (el.value !== d.newPin) el.value = d.newPin;
        break;
      // device dialog
      case "dev.name":
        d.data.name = v;
        break;
      case "dev.person":
        if (!committed) return;
        d.data.persons = v ? [...new Set([...(d.data.persons || []), el.dataset.id])] : (d.data.persons || []).filter((p) => p !== el.dataset.id);
        this._render();
        break;
      case "dev.default":
      case "dev.main":
        if (!committed) return;
        d.data[f.slice(4)] = v || null;
        this._render();
        break;
      case "dev.valid":
        if (!committed) return;
        d.data.pin_valid = v ? (v === "minutes" ? { mode: "minutes", minutes: d.data.pin_valid?.minutes || 5 } : { mode: v }) : null;
        this._render();
        break;
      case "dev.minutes":
        d.minutesRaw = v;
        break;
      case "dev.return":
        d.returnRaw = v;
        break;
      case "dev.elevate":
        if (!committed) return;
        d.data.elevate = v === "" ? null : v === "on";
        break;
      case "dev.overlay":
        if (!committed) return;
        d.data.overlay = v || null;
        break;
      // rooms
      case "room":
        if (!committed) return;
        this.draft.rooms = v ? [...new Set([...this.draft.rooms, el.dataset.id])] : this.draft.rooms.filter((a) => a !== el.dataset.id);
        this._change();
        this._render();
        break;
      // log filter
      case "log.kind":
      case "log.person":
        if (!committed) return;
        this.log[f.slice(4)] = v;
        this._render();
        break;
      // general
      case "set.elevate":
        if (!committed) return;
        s[f.slice(4)] = !!v;
        this._change();
        break;
      case "set.overlay":
        if (!committed) return;
        s.overlay = v;
        this._change();
        break;
      case "set.valid":
        if (!committed) return;
        s.pin_valid = v === "minutes" ? { mode: "minutes", minutes: s.pin_valid?.minutes || 5 } : { mode: v };
        this._change();
        this._render();
        break;
      case "set.minutes":
        s.pin_valid = { mode: "minutes", minutes: v === "" ? "" : Number(v) };
        this._change();
        break;
      case "set.cleanup":
        s.device_cleanup_days = v === "" ? "" : Number(v);
        this._change();
        break;
      default:
        break;
    }
  }

  _userOwner(userId, exceptId) {
    if (!userId) return null;
    return this.draft.persons.find((p) => p.id !== exceptId && (p.users || []).includes(userId)) || null;
  }

  _applyPerson() {
    const d = this.dlg;
    const t = this.t;
    const p = d.data;
    p.name = (p.ha_person ? this._pName(p) : p.name || "").trim();
    if (!p.name) {
      d.err = t.nameMissing;
      this._render();
      return;
    }
    const clean = pickPerson(p);
    if (p.isNew) clean.isNew = true;
    const i = this.draft.persons.findIndex((x) => x.id === p.id);
    if (i >= 0) this.draft.persons[i] = clean;
    else this.draft.persons.push(clean);
    this.dlg = null;
    this._change();
    this._render();
  }

  async _setPin(remove) {
    const d = this.dlg;
    const t = this.t;
    if (!d || d.type !== "person" || d.pinBusy) return;
    const pin = remove ? null : d.newPin;
    if (!remove && !/^\d{4,8}$/.test(pin || "")) {
      d.pinMsg = { err: t.pinInvalid };
      this._render();
      this._focus("[data-f='dlg.newpin']");
      return;
    }
    d.pinBusy = true;
    this._render();
    try {
      await this._ws({ type: `${WS}/admin_set_pin`, person: d.data.id, pin });
      const has = !remove;
      d.data.has_pin = has;
      for (const list of [this.config.persons, this.draft.persons]) {
        const p = list.find((x) => x.id === d.data.id);
        if (p) p.has_pin = has;
      }
      d.newPin = "";
      d.pinEdit = false;
      d.pinMsg = { ok: remove ? t.pinRemoved : t.pinSaved };
    } catch (err) {
      d.pinMsg = { err: S.errorText(this._hass, err) };
    }
    d.pinBusy = false;
    this._render();
  }

  _setLevel(pid, key, level) {
    const fn = (this.config.functions || []).find((f) => f.key === key);
    if (!fn || !LEVELS.includes(level)) return;
    const rights = this.draft.rights;
    const own = { ...(rights[pid] || {}) };
    if (level === fn.default) delete own[key];
    else own[key] = level;
    if (Object.keys(own).length) rights[pid] = own;
    else delete rights[pid];
    this.dirty = true;
    this.error = null;
    this._render();
  }

  _openDevice(id) {
    const dev = this.devices.find((x) => x.id === id);
    if (!dev) return;
    const data = {
      name: dev.name || "",
      persons: dev.persons == null ? null : [...dev.persons],
      default: dev.default || null,
      main: dev.main || null,
      return_after: dev.return_after ?? null,
      pin_valid: dev.pin_valid ? clone(dev.pin_valid) : null,
      elevate: dev.elevate ?? null,
      overlay: dev.overlay ?? null,
    };
    this.dlg = { type: "device", id, data, minutesRaw: String(data.pin_valid?.minutes ?? 5), returnRaw: data.return_after == null ? "" : String(data.return_after), adv: !!data.main };
    this._render();
  }

  async _saveDevice() {
    const d = this.dlg;
    const t = this.t;
    const data = clone(d.data);
    data.name = (data.name || "").trim();
    if (!data.name) {
      d.err = t.deviceNameMissing;
      this._render();
      return;
    }
    if (data.pin_valid?.mode === "minutes") {
      const n = intIn(d.minutesRaw, 1, 1440);
      if (n === null) {
        d.err = t.invalidMinutes;
        this._render();
        return;
      }
      data.pin_valid = { mode: "minutes", minutes: n };
    }
    if (data.main) {
      const raw = String(d.returnRaw ?? "").trim();
      const n = raw === "" ? null : intIn(raw, 1, 1440);
      if (raw !== "" && n === null) {
        d.err = t.invalidMinutes;
        this._render();
        return;
      }
      data.return_after = n;
    } else data.return_after = null;
    d.busy = true;
    d.err = null;
    this._render();
    try {
      this.devices = (await this._ws({ type: `${WS}/device_update`, device: d.id, fields: data })) || [];
      this.dlg = null;
      this._toast(t.deviceSaved);
    } catch (err) {
      d.busy = false;
      d.err = S.errorText(this._hass, err);
    }
    this._render();
  }

  async _deleteDevice(id) {
    try {
      this.devices = (await this._ws({ type: `${WS}/device_delete`, device: id })) || [];
      this.dlg = null;
      this._toast(this.t.deviceDeleted);
    } catch (err) {
      this.dlg = null;
      this.error = S.errorText(this._hass, err);
    }
    this._render();
  }

  _validate() {
    const t = this.t;
    const persons = this.draft.persons;
    if (persons.some((p) => !this._pName(p).trim())) return t.nameMissing;
    if (new Set(persons.map((p) => p.id)).size !== persons.length) return S.tr(this._hass).errors.duplicate_person;
    const users = persons.flatMap((p) => p.users || []);
    if (new Set(users).size !== users.length) return S.tr(this._hass).errors.user_twice;
    if (persons.length && !persons.some((p) => p.admin)) return S.tr(this._hass).errors.no_admin;
    const s = this.draft.settings;
    if (s.pin_valid.mode === "minutes" && intIn(s.pin_valid.minutes, 1, 1440) === null) return t.invalidMinutes;
    if (intIn(s.device_cleanup_days, 7, 3650) === null) return t.invalidDays;
    return null;
  }

  /** What `save` expects; see SAVE_SCHEMA in the backend. */
  _payload() {
    const d = this.draft;
    const ids = new Set(d.persons.map((p) => p.id));
    const keys = new Set((this.config.functions || []).map((f) => f.key));
    const rights = {};
    for (const [pid, levels] of Object.entries(d.rights || {})) {
      if (!ids.has(pid)) continue;
      const own = Object.fromEntries(Object.entries(levels || {}).filter(([k, l]) => LEVELS.includes(l) && (keys.has(k) || /^[a-z0-9_]+\.[a-z0-9_]+$/.test(k))));
      if (Object.keys(own).length) rights[pid] = own;
    }
    const s = d.settings;
    return {
      ...(this.config.revision ? { revision: this.config.revision } : {}),
      persons: d.persons.map((p) => ({
        id: p.id,
        name: this._pName(p).trim().slice(0, 60),
        ha_person: p.ha_person || null,
        users: [...(p.users || [])],
        admin: !!p.admin,
        pin_mode: PIN_MODES.includes(p.pin_mode) ? p.pin_mode : "none",
        picture: (p.picture || "").trim().slice(0, 500) || null,
      })),
      rights,
      rooms: [...d.rooms],
      settings: {
        sidebar: !!s.sidebar,
        pin_valid: s.pin_valid.mode === "minutes" ? { mode: "minutes", minutes: Number(s.pin_valid.minutes) } : { mode: s.pin_valid.mode },
        overlay: OVERLAYS.includes(s.overlay) ? s.overlay : "top_right",
        elevate: !!s.elevate,
        device_cleanup_days: Number(s.device_cleanup_days),
      },
    };
  }

  async _save() {
    const t = this.t;
    const invalid = this._validate();
    if (invalid) {
      this.error = fmt(t.saveError, { msg: invalid });
      this._render();
      return;
    }
    this.saving = true;
    this.error = null;
    this._render();
    try {
      const config = await this._ws({ type: `${WS}/save`, ...this._payload() });
      this._setConfig(config);
      this.saving = false;
      this._toast(t.saved);
      // Saving may repair devices that pointed to deleted persons.
      this._hass.callWS({ type: `${WS}/devices` }).then((list) => {
        this.devices = list || [];
        this._render();
      }, () => {});
    } catch (err) {
      this.saving = false;
      this.error = fmt(t.saveError, { msg: S.errorText(this._hass, err) });
    }
    this._render();
  }

  async _export() {
    try {
      const data = await this._ws({ type: `${WS}/export` });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const day = new Date();
      a.href = url;
      a.download = `cloudless-who-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      this._toast(this.t.exported);
    } catch (err) {
      this.error = S.errorText(this._hass, err);
      this._render();
    }
  }

  _toast(text) {
    this.toastText = text;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.toastText = null;
      this._render();
    }, 2400);
  }

  _syncMenu() {
    const btn = this.shadowRoot?.querySelector("ha-menu-button");
    if (btn) {
      btn.hass = this._hass;
      btn.narrow = this._narrow;
    }
    const bar = this.shadowRoot?.querySelector("cloudless-bar");
    if (bar) bar.hass = this._hass;
  }

  // ---- rendering -----------------------------------------------------------------------------

  _render() {
    if (!this._hass) return;
    const scroller = this.shadowRoot.querySelector(".scroller");
    const top = scroller ? scroller.scrollTop : 0;
    const dbody = this.shadowRoot.querySelector(".dbody");
    const dtop = dbody ? dbody.scrollTop : 0;
    const active = this.shadowRoot.activeElement;
    const focusKey = active?.dataset?.f ? `${active.dataset.f}|${active.dataset.id || ""}` : null;
    let caret = null;
    try {
      if (active && typeof active.selectionStart === "number") caret = [active.selectionStart, active.selectionEnd];
    } catch (_err) {
      caret = null;
    }
    const openDetails = this.shadowRoot.querySelector("details.adv")?.open;
    if (this.dlg?.type === "device" && openDetails !== undefined) this.dlg.adv = openDetails;

    const t = this.t;
    let body;
    const center = (icon, text, extra = "") => `<div class="center"><div class="big">${svg(icon, 28)}</div><div>${esc(text)}</div>${extra}</div>`;
    if (this.loadState === "loading" || this.loadState === "idle") body = `<div class="center">${esc(t.loading)}</div>`;
    else if (this.loadState === "forbidden") body = center("shield", t.notAdmin);
    else if (this.loadState === "notloaded") body = center("info", t.notLoaded);
    else if (this.loadState === "pin") {
      const name = window.cloudlessWho?.active?.name;
      body = center("lock", name ? fmt(t.needPin, { name }) : t.needPinAnon, `<div class="inline"><button class="btn accent" data-act="pin-unlock">${svg("unlock", 16, 2)}${esc(t.enterPin)}</button><button class="btn" data-act="retry">${esc(t.retry)}</button></div>`);
    } else if (this.loadState === "denied") {
      body = center("shield", t.denied, `<div class="inline">${window.cloudlessWho ? `<button class="btn" data-act="choose-person">${svg("swap", 16)}${esc(t.choosePerson)}</button>` : ""}<button class="btn" data-act="retry">${esc(t.retry)}</button></div>`);
    } else if (this.loadState === "error") {
      body = center("alert", t.loadError, `<div style="font-size:13px">${esc(S.errorText(this._hass, this.loadError))}</div><button class="btn" data-act="retry">${esc(t.retry)}</button>`);
    } else body = this._renderMain();

    const menu = customElements.get("ha-menu-button")
      ? "<ha-menu-button></ha-menu-button>"
      : this._narrow
        ? `<button class="menu-fallback" data-act="menu" aria-label="Menu">${svg("menu", 22)}</button>`
        : "";
    const switcher = customElements.get("cloudless-who-switcher") ? `<cloudless-who-switcher size="small"></cloudless-who-switcher>` : "";

    this.shadowRoot.innerHTML = `<style>${CSS}</style>
      <div class="root">
        <div class="toolbar">${menu}${customElements.get("cloudless-bar") ? `<cloudless-bar current="cloudless-who"></cloudless-bar>` : `<div class="title">${esc(t.title)}</div>`}${switcher}</div>
        <div class="scroller">${body}</div>
      </div>
      ${this.dlg ? this._renderDialog() : ""}
      ${this.dirty && this.loadState === "ready" ? this._renderSaveBar() : ""}
      ${this.toastText ? `<div class="toast" role="status">${svg("check", 16, 2.2)}${esc(this.toastText)}</div>` : ""}`;

    this._syncMenu();
    const sc = this.shadowRoot.querySelector(".scroller");
    if (sc) sc.scrollTop = top;
    const db = this.shadowRoot.querySelector(".dbody");
    if (db) db.scrollTop = dtop;
    if (focusKey) {
      const [f, id] = focusKey.split("|");
      const el = this.shadowRoot.querySelector(`[data-f="${f}"]${id ? `[data-id="${id}"]` : ""}`);
      if (el && el.focus) {
        el.focus();
        try {
          if (caret && typeof el.setSelectionRange === "function") el.setSelectionRange(caret[0], caret[1]);
        } catch (_err) {
          // some input types have no caret
        }
      }
    }
  }

  _renderSaveBar() {
    const t = this.t;
    return `<div class="savebar" role="region" aria-label="${esc(t.unsaved)}"><span class="stxt"><i></i>${esc(t.unsaved)}</span>
      <button class="btn ghost" data-act="discard" ${this.saving ? "disabled" : ""}>${esc(t.discard)}</button>
      <button class="btn accent" data-act="save" ${this.saving ? "disabled" : ""}>${svg("check", 16, 2.2)}${esc(this.saving ? t.saving : t.save)}</button></div>`;
  }

  _renderMain() {
    const t = this.t;
    const tabs = TABS.map(
      (k) => `<button class="tab ${this.tab === k ? "sel" : ""}" data-act="tab" data-tab="${k}" role="tab" aria-selected="${this.tab === k}">${svg(TAB_ICONS[k], 17)}${esc(t.tabs[k])}</button>`,
    ).join("");
    const banner = this.error
      ? `<div class="banner" role="alert">${svg("alert", 18)}<span>${esc(this.error)}</span><button class="btn ghost small x" data-act="dismiss" aria-label="${esc(t.close)}">${svg("close", 16)}</button></div>`
      : "";
    const content = {
      persons: () => this._renderPersons(),
      rights: () => this._renderRights(),
      devices: () => this._renderDevices(),
      rooms: () => this._renderRooms(),
      log: () => this._renderLog(),
      general: () => this._renderGeneral(),
    }[this.tab]();
    return `<div class="wrap"><div class="tabs" role="tablist">${tabs}</div>${banner}${content}</div>`;
  }

  _head(title, intro, actions = "") {
    return `<div class="head"><div><h2>${esc(title)}</h2>${intro ? `<p>${esc(intro)}</p>` : ""}</div>${actions}</div>`;
  }

  // -- persons --

  _renderPersons() {
    const t = this.t;
    const persons = [...this.draft.persons].sort((a, b) => this._pName(a).localeCompare(this._pName(b)));
    const tiles = persons
      .map((p) => {
        const badges = [];
        if (p.admin) badges.push(`<span class="badge accent">${svg("shield", 13)}${esc(t.whoAdmin)}</span>`);
        badges.push(`<span class="badge">${svg(p.pin_mode === "none" ? "unlock" : "lock", 13)}${esc(t.pinModes[p.pin_mode] || p.pin_mode)}</span>`);
        if (p.has_pin) badges.push(`<span class="badge">${svg("key", 13)}${esc(t.pinSet)}</span>`);
        else if (p.pin_mode !== "none") badges.push(`<span class="badge warn">${svg("alert", 13)}${esc(t.pinMissing)}</span>`);
        const users = (p.users || []).map((u) => this._userName(u) || u);
        const meta = [p.ha_person || t.noHaPerson, users.length ? users.join(", ") : t.noUsers];
        return `<button class="ptile" data-act="edit-person" data-id="${esc(p.id)}">
          ${avatar(this._pub(p), 52)}
          <span class="pinfo"><span class="pname">${esc(this._pName(p))}${p.isNew ? `<span class="badge new">${esc(t.newBadge)}</span>` : ""}</span>
          <span class="pmeta">${meta.map(esc).join(" · ")}</span>
          <span class="badges">${badges.join("")}</span></span></button>`;
      })
      .join("");
    return `${this._head(t.tabs.persons, t.personsIntro, `<button class="btn primary" data-act="new-person">${svg("plus", 16, 2.2)}${esc(t.newPerson)}</button>`)}
      ${persons.length ? `<div class="grid">${tiles}</div>` : `<div class="empty">${esc(t.noPersons)}</div>`}`;
  }

  // -- rights --

  _renderRights() {
    const t = this.t;
    const persons = [...this.draft.persons].sort((a, b) => this._pName(a).localeCompare(this._pName(b)));
    const fns = this.config.functions || [];
    const legend = `<div class="legend">
      ${LEVELS.map((l) => `<span class="li"><span class="sw ${l}">${svg(LEVEL_ICONS[l], 14, 2.2)}</span>${esc(t.levels[l])}</span>`).join("")}
      <span class="li"><span class="dot"></span>${esc(t.legendDeviation)}</span>
      <span class="li">${svg("info", 14)}${esc(t.legendPin)}</span></div>`;
    if (!persons.length) return `${this._head(t.tabs.rights, t.rightsIntro)}<div class="empty">${esc(t.noPersonsRights)}</div>`;
    if (!fns.length) return `${this._head(t.tabs.rights, t.rightsIntro)}<div class="empty">${esc(t.noFunctions)}</div>`;
    const groups = new Map();
    for (const fn of fns) {
      if (!groups.has(fn.domain)) groups.set(fn.domain, []);
      groups.get(fn.domain).push(fn);
    }
    const order = [...groups.keys()].sort((a, b) => (a === "cloudless_who" ? -1 : b === "cloudless_who" ? 1 : domainLabel(a).localeCompare(domainLabel(b))));
    const head = `<tr><th class="fn">${esc(t.function)}</th>${persons
      .map((p) => {
        let sub = t.pinModes[p.pin_mode];
        if (p.admin) sub = t.whoAdmin;
        else if (p.pin_mode === "functions" && !p.has_pin) sub = `${sub} · ${t.pinMissing}`;
        return `<th><div class="ph">${avatar(this._pub(p), 30)}<span class="pn">${esc(this._pName(p))}</span><small>${esc(sub)}</small></div></th>`;
      })
      .join("")}</tr>`;
    const rows = order
      .map((domain) => {
        const list = groups.get(domain);
        const grp = `<tr class="grp"><td class="fn">${esc(domainLabel(domain))}</td><td colspan="${persons.length}"></td></tr>`;
        return (
          grp +
          list
            .map((fn) => {
              const meta = [`<span>${esc(fmt(t.standard, { level: t.levels[fn.default] || fn.default }))}</span>`];
              if (fn.admin) meta.push(`<span>· ${esc(t.adminFn)}</span>`);
              const cells = persons
                .map((p) => {
                  if (p.admin) return `<td class="cell"><span class="always">${svg("shield", 13)}${esc(t.always)}</span></td>`;
                  const own = this.draft.rights[p.id]?.[fn.key];
                  const level = own || fn.default;
                  const dev = own !== undefined && own !== fn.default;
                  const btns = LEVELS.map(
                    (l) => `<button class="${l} ${l === level ? "sel" : ""}" data-act="level" data-p="${esc(p.id)}" data-k="${esc(fn.key)}" data-l="${l}"
                      title="${esc(t.levels[l])}" aria-label="${esc(`${this._pName(p)} · ${this._fnName(fn)}: ${t.levels[l]}`)}" aria-pressed="${l === level}">${svg(LEVEL_ICONS[l], 16, 2.1)}</button>`,
                  ).join("");
                  return `<td class="cell ${dev ? "dev" : ""}"><div class="tri" role="group">${btns}</div></td>`;
                })
                .join("");
              return `<tr><td class="fn"><div class="fname">${esc(this._fnName(fn))}</div><div class="fmeta">${meta.join("")}</div></td>${cells}</tr>`;
            })
            .join("")
        );
      })
      .join("");
    return `${this._head(t.tabs.rights, t.rightsIntro)}${legend}
      <div class="card tablewrap"><table class="rights"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
  }

  // -- devices --

  _renderDevices() {
    const t = this.t;
    const mine = window.cloudlessWho?.snapshot?.device?.id;
    if (!this.devices.length) return `${this._head(t.tabs.devices, t.devicesIntro)}<div class="empty">${esc(t.noDevices)}</div>`;
    const rows = this.devices
      .map((dev) => {
        const logins = dev.logins === 1 ? t.loginsOne : dev.logins ? fmt(t.loginsMany, { n: dev.logins }) : t.loginsNone;
        const meta = [dev.user_name || t.unknownUser, fmt(t.seen, { ago: S.fmtAgo(this._hass, dev.last_seen) }), logins];
        const badges = [];
        if (dev.main) badges.push(`<span class="badge">${svg("return", 13)}${esc(fmt(t.returnBadge, { name: this._personLabel(dev.main), n: dev.return_after || "–" }))}</span>`);
        if (dev.persons) badges.push(`<span class="badge">${svg("users", 13)}${esc(fmt(t.onlyBadge, { names: dev.persons.map((p) => this._personLabel(p)).join(", ") || "–" }))}</span>`);
        if (dev.overlay === "off") badges.push(`<span class="badge">${esc(`${t.overlay}: ${t.overlayModes.off}`)}</span>`);
        if (dev.elevate === true) badges.push(`<span class="badge">${svg("shield", 13)}${esc(t.elevate)}</span>`);
        const active = dev.active ? this._person(dev.active) : null;
        return `<button class="row" data-act="edit-device" data-id="${esc(dev.id)}">
          <span class="ric">${svg("tablet", 20)}</span>
          <span class="rinfo"><span class="rname">${esc(dev.name)}${dev.id === mine ? `<span class="tag">${esc(t.thisDevice)}</span>` : ""}</span>
            <span class="rmeta">${meta.map(esc).join(" · ")}</span>${badges.length ? `<span class="badges">${badges.join("")}</span>` : ""}</span>
          <span class="rside person">${active ? `${avatar(this._pub(active), 30)}<span>${esc(this._pName(active))}</span>` : `${avatar(null, 30)}<span class="muted">${esc(t.nobody)}</span>`}</span>
          <span class="chev">${svg("chevR", 18)}</span></button>`;
      })
      .join("");
    return `${this._head(t.tabs.devices, t.devicesIntro)}<div class="card list">${rows}</div>`;
  }

  // -- rooms --

  _renderRooms() {
    const t = this.t;
    const areas = this.config.areas || [];
    if (!areas.length) return `${this._head(t.tabs.rooms, t.roomsIntro)}<div class="empty">${esc(t.noAreas)}</div>`;
    const saved = new Map((this.config.rooms || []).map((r) => [r.area, r]));
    const on = new Set(this.draft.rooms);
    const rows = areas
      .map((a) => {
        const isOn = on.has(a.area_id);
        const room = saved.get(a.area_id);
        let side = `<span class="muted">${esc(t.roomOff)}</span>`;
        if (isOn && !room) side = `<span class="muted">${esc(t.roomNew)}</span>`;
        else if (isOn && room) {
          const p = room.person ? this._person(room.person) : null;
          const since = room.since ? `<span class="muted">${esc(fmt(t.since, { time: S.fmtDateTime(this._hass, room.since) }))}</span>` : "";
          side = p ? `${avatar(this._pub(p), 30)}<span>${esc(this._pName(p))}</span>${since}` : `${avatar(null, 30)}<span class="muted">${esc(t.nobody)}</span>`;
        }
        return `<label class="row">
          <span class="switch"><input type="checkbox" data-f="room" data-id="${esc(a.area_id)}" ${isOn ? "checked" : ""} aria-label="${esc(a.name)}"><span></span></span>
          <span class="rinfo"><span class="rname">${esc(a.name)}</span><span class="rmeta">${esc(a.area_id)}</span></span>
          <span class="rside person">${side}</span></label>`;
      })
      .join("");
    return `${this._head(t.tabs.rooms, t.roomsIntro)}<div class="card list">${rows}</div>`;
  }

  // -- log --

  _logText(e) {
    const t = this.t;
    const L = t.logText;
    const person = (id) => this._personLabel(id);
    const vars = {
      device: e.device ? this._deviceName(e.device) : "",
      from: person(e.person_from),
      to: person(e.person_to),
      person: person(e.person),
      area: e.area ? this._areaName(e.area) : "",
      until: e.until ? S.fmtTime(this._hass, e.until) : "",
      mode: t.logMode[e.mode] || e.mode || "",
    };
    switch (e.kind) {
      case "pin_set":
        return fmt(e.detail === "admin" ? L.pin_admin : e.detail === "removed" ? L.pin_removed : L.pin_own, vars);
      case "persons":
        if (e.detail === "picture") return fmt(L.picture, vars);
        return e.removed?.length ? fmt(L.persons_removed, { names: e.removed.map(person).join(", ") }) : L.persons;
      case "device":
        return fmt(L[`device_${e.detail}`] || L.device_changed, vars);
      default:
        return fmt(L[e.kind] || e.kind, vars);
    }
  }

  _renderLog() {
    const t = this.t;
    const { kind, person } = this.log;
    const persons = [...this.draft.persons].sort((a, b) => this._pName(a).localeCompare(this._pName(b)));
    const filters = `<div class="filters">
      <label class="field"><span class="label">${esc(t.filterKind)}</span><select class="input" data-f="log.kind">
        <option value="">${esc(t.all)}</option>${LOG_KINDS.map((k) => `<option value="${k}" ${kind === k ? "selected" : ""}>${esc(t.kinds[k])}</option>`).join("")}</select></label>
      <label class="field"><span class="label">${esc(t.filterPerson)}</span><select class="input" data-f="log.person">
        <option value="">${esc(t.all)}</option>${persons.map((p) => `<option value="${esc(p.id)}" ${person === p.id ? "selected" : ""}>${esc(this._pName(p))}</option>`).join("")}</select></label></div>`;
    const list = this.log.entries.filter(
      (e) => (!kind || e.kind === kind) && (!person || [e.person, e.person_from, e.person_to].includes(person) || (e.removed || []).includes(person)),
    );
    const rows = list
      .map((e) => {
        const bad = ["pin_wrong", "locked"].includes(e.kind);
        const good = ["unlock", "switch", "return"].includes(e.kind);
        const sub = e.user ? fmt(t.byUser, { user: this._userName(e.user) || e.user }) : ["return"].includes(e.kind) || (e.kind === "room" && !e.user) ? t.automation : "";
        return `<div class="lrow"><span class="lt">${esc(S.fmtDateTime(this._hass, e.ts))}</span>
          <span class="lk ${bad ? "bad" : good ? "good" : ""}" title="${esc(t.kinds[e.kind] || e.kind)}">${svg(LOG_ICONS[e.kind] || "info", 16)}</span>
          <span class="lx"><span>${esc(this._logText(e))}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</span></div>`;
      })
      .join("");
    let content;
    if (!this.log.loaded && this.log.loading) content = `<div class="empty">${esc(t.loading)}</div>`;
    else if (!this.log.entries.length) content = `<div class="empty">${esc(t.logEmpty)}</div>`;
    else {
      const more = this.log.end ? "" : `<div class="more"><button class="btn" data-act="log-more" ${this.log.loading ? "disabled" : ""}>${esc(this.log.loading ? t.loading : t.logMore)}</button></div>`;
      content = `<div class="card list">${rows || `<div class="empty" style="border:0">${esc(t.logFilteredEmpty)}</div>`}${more}</div>`;
    }
    return `${this._head(t.tabs.log, t.logIntro)}${filters}${content}`;
  }

  // -- general --

  _renderGeneral() {
    const t = this.t;
    const s = this.draft.settings;
    const pv = s.pin_valid || { mode: "minutes", minutes: 5 };
    const sw = (f, on, label) => `<span class="switch"><input type="checkbox" data-f="${f}" ${on ? "checked" : ""} aria-label="${esc(label)}"><span></span></span>`;
    const row = (title, help, control, cls = "") => `<div class="srow"><div class="st"><span class="stitle">${esc(title)}</span>${help ? `<span class="shelp">${esc(help)}</span>` : ""}</div><div class="sc ${cls}">${control}</div></div>`;
    const valid = `<select class="input" data-f="set.valid" aria-label="${esc(t.pinValid)}">${VALID.map((m) => `<option value="${m}" ${pv.mode === m ? "selected" : ""}>${esc(t.validModes[m])}</option>`).join("")}</select>${
      pv.mode === "minutes" ? `<input class="input num" type="number" min="1" max="1440" step="1" inputmode="numeric" data-f="set.minutes" value="${esc(pv.minutes)}" aria-label="${esc(t.minutes)}"><span class="shelp">${esc(t.minutes)}</span>` : ""
    }`;
    const overlay = `<select class="input" data-f="set.overlay" aria-label="${esc(t.overlay)}">${OVERLAYS.map((m) => `<option value="${m}" ${s.overlay === m ? "selected" : ""}>${esc(t.overlayModes[m])}</option>`).join("")}</select>`;
    const cleanup = `<span class="shelp">${esc(t.afterDays)}</span><input class="input num" type="number" min="7" max="3650" step="1" inputmode="numeric" data-f="set.cleanup" value="${esc(s.device_cleanup_days)}" aria-label="${esc(t.cleanup)}"><span class="shelp">${esc(t.days)}</span>`;
    return `${this._head(t.tabs.general, t.generalIntro)}
      <div class="card">
        ${row(t.pinValid, t.pinValidHelp, valid)}
        ${row(t.overlay, t.overlayHelp, overlay)}
        ${row(t.elevate, t.elevateHelp, sw("set.elevate", s.elevate, t.elevate), "sw")}
        ${row(t.cleanup, t.cleanupHelp, cleanup)}
      </div>
      <div class="card">${row(t.exportTitle, t.exportHelp, `<button class="btn" data-act="export">${svg("download", 16)}${esc(t.exportBtn)}</button>`)}</div>`;
  }

  // -- dialogs --

  _renderDialog() {
    const d = this.dlg;
    let inner = "";
    if (d.type === "person") inner = this._renderPersonDialog(d);
    else if (d.type === "device") inner = this._renderDeviceDialog(d);
    else if (d.type === "confirm") inner = this._renderConfirm(d);
    return `<div class="overlay" data-act="overlay">${inner}</div>`;
  }

  _renderConfirm(d) {
    const t = this.t;
    return `<div class="dialog small" role="alertdialog" aria-modal="true">
      <div class="dbody" style="padding-top:24px"><p>${esc(d.text)}</p></div>
      <div class="dfoot"><span class="spacer"></span><button class="btn ghost" data-act="close">${esc(t.cancel)}</button>
      <button class="btn danger" data-act="confirm-ok">${svg("trash", 16)}${esc(d.ok)}</button></div></div>`;
  }

  _renderPersonDialog(d) {
    const t = this.t;
    const p = d.data;
    const saved = (this.config.persons || []).some((x) => x.id === p.id);
    const haOptions = (this.config.ha_persons || [])
      .map((h) => {
        const owner = this.draft.persons.find((x) => x.id !== p.id && x.ha_person === h.entity_id);
        return `<option value="${esc(h.entity_id)}" ${p.ha_person === h.entity_id ? "selected" : ""} ${owner ? "disabled" : ""}>${esc(h.name)}${owner ? ` (${esc(fmt(t.linkedTo, { name: this._pName(owner) }))})` : ""}</option>`;
      })
      .join("");
    const users = (this.config.users || [])
      .map((u) => {
        const owner = this._userOwner(u.id, p.id);
        const on = (p.users || []).includes(u.id);
        return `<label class="chk ${owner ? "off" : ""}"><input type="checkbox" data-f="dlg.user" data-id="${esc(u.id)}" ${on ? "checked" : ""} ${owner ? "disabled" : ""}>
          <span class="ct"><span>${esc(u.name || u.id)}</span>${owner ? `<small>${esc(fmt(t.userOf, { name: this._pName(owner) }))}</small>` : ""}</span>
          ${u.is_admin ? `<span class="tag">${esc(t.adminUser)}</span>` : ""}</label>`;
      })
      .join("");
    const modes = PIN_MODES.map((m) => `<button class="${p.pin_mode === m ? "sel" : ""}" data-act="dlg-pinmode" data-v="${m}" aria-pressed="${p.pin_mode === m}">${esc(t.pinModeLabels[m])}</button>`).join("");
    let warn = "";
    if (!p.has_pin && p.pin_mode === "functions") warn = `<div class="hint warn">${svg("alert", 16)}<span>${esc(t.pinWarnFunctions)}</span></div>`;
    if (!p.has_pin && p.pin_mode === "login") warn = `<div class="hint warn">${svg("alert", 16)}<span>${esc(t.pinWarnLogin)}</span></div>`;
    if (p.admin && p.pin_mode !== "login") warn += `<div class="hint warn">${svg("alert", 16)}<span>${esc(t.pinWarnAdmin)}</span></div>`;
    let pinBox;
    if (!saved) pinBox = `<div class="hint">${svg("info", 16)}<span>${esc(t.pinAfterSave)}</span></div>`;
    else {
      const msg = d.pinMsg ? `<span class="${d.pinMsg.err ? "errmsg" : "okmsg"}" role="status">${esc(d.pinMsg.err || d.pinMsg.ok)}</span>` : "";
      pinBox = `<div class="pinbox">
        <div class="inline">${svg(p.has_pin ? "key" : "unlock", 16)}<span>${esc(p.has_pin ? t.pinHas : t.pinNo)}</span></div>
        <div class="pinrow"><input class="input pin" type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" placeholder="${esc(t.pinNew)}"
          data-f="dlg.newpin" value="${esc(d.newPin || "")}" aria-label="${esc(t.pinNew)}" ${d.pinBusy ? "disabled" : ""}>
          <button class="btn" data-act="pin-set" ${d.pinBusy ? "disabled" : ""}>${esc(p.has_pin ? t.pinChange : t.pinSave)}</button>
          ${p.has_pin ? `<button class="btn ghost danger" data-act="pin-remove" ${d.pinBusy ? "disabled" : ""}>${esc(t.pinRemove)}</button>` : ""}</div>
        ${msg}</div>`;
    }
    const linked = !!p.ha_person;
    return `<div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(d.isNew ? t.addPerson : t.editPerson)}">
      <div class="dhead">${avatar(this._pub({ ...p, name: this._pName(p) || "?" }), 48)}<div style="flex:1;min-width:0"><h3>${esc(d.isNew ? t.addPerson : t.editPerson)}</h3><div class="sub">${esc(p.id)}</div></div>
        <button class="btn ghost small" data-act="close" aria-label="${esc(t.close)}">${svg("close", 18)}</button></div>
      <div class="dbody">
        ${d.err ? `<div class="banner">${svg("alert", 18)}<span>${esc(d.err)}</span></div>` : ""}
        <div class="two">
          <label class="field"><span class="label">${esc(t.haPerson)}</span><select class="input" data-f="dlg.ha_person"><option value="">${esc(t.haPersonNone)}</option>${haOptions}</select>
            ${linked ? `<span class="help">${esc(t.haPersonHelp)}</span>` : ""}</label>
          <label class="field"><span class="label">${esc(t.name)}</span><input class="input" data-f="dlg.name" maxlength="60" value="${esc(linked ? this._pName(p) : p.name)}" ${linked ? "disabled" : ""}></label>
        </div>
        <div class="field"><span class="label">${esc(t.picture)}</span><div class="inline">${avatar(this._pub({ ...p, name: this._pName(p) || "?" }), 48)}<button class="btn" data-act="picture">${svg("image", 16)}${esc(S.tr(this._hass).picChange)}</button></div>
          <span class="help">${esc(t.pictureHelp)}</span></div>
        <div class="field"><span class="label">${esc(t.haUsers)}</span><div class="checks">${users || `<div class="chk off">${esc(t.noHaUsers)}</div>`}</div><span class="help">${esc(t.haUsersHelp)}</span></div>
        <div class="field"><span class="label">${esc(t.pinMode)}</span><div class="seg" role="group">${modes}</div><span class="help">${esc(t.pinModeHelp[p.pin_mode])}</span></div>
        <label class="toggle"><span class="tt"><span class="ttitle">${esc(t.adminToggle)}</span><span class="help" style="margin:0">${esc(t.adminHelp)}</span></span>
          <span class="switch"><input type="checkbox" data-f="dlg.admin" ${p.admin ? "checked" : ""}><span></span></span></label>
        ${d.isNew ? "" : this._rhythmField(p)}
        <div class="sect"><h4>${esc(t.pinTitle)}</h4>${warn}${pinBox}</div>
      </div>
      <div class="dfoot">${d.isNew ? "" : `<button class="btn ghost danger" data-act="delete-person">${svg("trash", 16)}${esc(t.deletePerson)}</button>`}<span class="spacer"></span>
        <button class="btn ghost" data-act="close">${esc(t.cancel)}</button><button class="btn accent" data-act="apply-person">${esc(t.apply)}</button></div></div>`;
  }

  _renderDeviceDialog(d) {
    const t = this.t;
    const x = d.data;
    const s = this.draft.settings;
    const persons = this._savedPersons();
    const opt = (value, label, sel) => `<option value="${esc(value)}" ${sel ? "selected" : ""}>${esc(label)}</option>`;
    const choosable = x.persons === null ? persons : persons.filter((p) => x.persons.includes(p.id));
    const personSelect = (f, value, emptyLabel) =>
      `<select class="input" data-f="${f}">${opt("", emptyLabel, !value)}${choosable.map((p) => opt(p.id, p.name, value === p.id)).join("")}</select>`;
    const some = x.persons !== null;
    const checks = persons
      .map((p) => `<label class="chk"><input type="checkbox" data-f="dev.person" data-id="${esc(p.id)}" ${(x.persons || []).includes(p.id) ? "checked" : ""}>${avatar(p, 28)}<span class="ct">${esc(p.name)}</span></label>`)
      .join("");
    const pv = x.pin_valid;
    const validSel = `<select class="input" data-f="dev.valid">${opt("", fmt(t.asGeneral, { value: this._validText() }), !pv)}${VALID.map((m) => opt(m, t.validModes[m], pv?.mode === m)).join("")}</select>`;
    const elevSel = `<select class="input" data-f="dev.elevate">${opt("", fmt(t.asGeneral, { value: s.elevate ? t.on : t.off }), x.elevate === null)}${opt("on", t.on, x.elevate === true)}${opt("off", t.off, x.elevate === false)}</select>`;
    const ovSel = `<select class="input" data-f="dev.overlay">${opt("", fmt(t.asGeneral, { value: t.overlayModes[s.overlay] }), !x.overlay)}${OVERLAYS.map((m) => opt(m, t.overlayModes[m], x.overlay === m)).join("")}</select>`;
    const unsaved = this.draft.persons.some((p) => p.isNew);
    return `<div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(t.editDevice)}">
      <div class="dhead"><span class="ric" style="width:48px;height:48px;border-radius:16px;background:var(--w-chip);display:flex;align-items:center;justify-content:center;color:var(--w-mut)">${svg("tablet", 22)}</span>
        <div style="flex:1;min-width:0"><h3>${esc(t.editDevice)}</h3><div class="sub">${esc(d.id)}</div></div>
        <button class="btn ghost small" data-act="close" aria-label="${esc(t.close)}">${svg("close", 18)}</button></div>
      <div class="dbody">
        ${d.err ? `<div class="banner">${svg("alert", 18)}<span>${esc(d.err)}</span></div>` : ""}
        <label class="field"><span class="label">${esc(t.name)}</span><input class="input" data-f="dev.name" maxlength="60" value="${esc(x.name)}"></label>
        <div class="field"><span class="label">${esc(t.selectable)}</span>
          <div class="seg" role="group"><button class="${some ? "" : "sel"}" data-act="dev-mode" data-v="all">${esc(t.selectableAll)}</button><button class="${some ? "sel" : ""}" data-act="dev-mode" data-v="some">${esc(t.selectableSome)}</button></div>
          ${some ? `<div class="checks" style="margin-top:10px">${checks}</div>${(x.persons || []).length ? "" : `<span class="help">${esc(t.selectableNone)}</span>`}` : ""}
          ${unsaved ? `<span class="help">${esc(t.savedPersonsOnly)}</span>` : ""}</div>
        <div class="two">
          <label class="field"><span class="label">${esc(t.defaultPerson)}</span>${personSelect("dev.default", x.default, t.userPerson)}<span class="help">${esc(t.defaultHelp)}</span></label>
          <label class="field"><span class="label">${esc(t.overlay)}</span>${ovSel}</label>
        </div>
        <div class="field"><span class="label">${esc(t.pinValid)}</span><div class="inline">${validSel}${
          pv?.mode === "minutes" ? `<input class="input num" type="number" min="1" max="1440" step="1" inputmode="numeric" data-f="dev.minutes" value="${esc(d.minutesRaw)}" aria-label="${esc(t.minutes)}"><span class="help" style="margin:0">${esc(t.minutes)}</span>` : ""
        }</div></div>
        <label class="field"><span class="label">${esc(t.elevate)}</span>${elevSel}<span class="help">${esc(t.elevateHelp)}</span></label>
        <details class="adv" ${d.adv ? "open" : ""}><summary>${svg("chevR", 16)}${esc(t.advanced)}</summary><div class="advbody">
          <label class="field"><span class="label">${esc(t.mainPerson)}</span>${personSelect("dev.main", x.main, t.none)}<span class="help">${esc(t.mainHelp)}</span></label>
          <label class="field"><span class="label">${esc(t.returnAfter)}</span><div class="inline"><input class="input num" type="number" min="1" max="1440" step="1" inputmode="numeric"
            data-f="dev.return" value="${esc(d.returnRaw)}" ${x.main ? "" : "disabled"}><span class="help" style="margin:0">${esc(t.minutes)}</span></div></label>
        </div></details>
      </div>
      <div class="dfoot"><button class="btn ghost danger" data-act="delete-device">${svg("trash", 16)}${esc(t.deleteDevice)}</button><span class="spacer"></span>
        <button class="btn ghost" data-act="close">${esc(t.cancel)}</button>
        <button class="btn accent" data-act="save-device" ${d.busy ? "disabled" : ""}>${esc(d.busy ? t.saving : t.save)}</button></div></div>`;
  }
}

if (!customElements.get("cloudless-who-panel")) customElements.define("cloudless-who-panel", WhoPanel);
