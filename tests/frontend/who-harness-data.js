// Sample data and a fake Who backend with a mock `hass` for the harness pages.
// The fake follows the websocket contract of the backend: errors as {code: "cloudless_who_<code>", message: JSON or code}.

const MIN = 60000;
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

function portrait(c1, c2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/>
    <circle cx="50" cy="41" r="17" fill="#fff" fill-opacity=".82"/><path d="M17 100c2-21 16-33 33-33s31 12 33 33z" fill="#fff" fill-opacity=".82"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const IDS = {
  matt: "p_1a2b3c4d",
  regina: "p_5e6f7a8b",
  guest: "p_9c0d1e2f",
  kitchen: "d_8c1e44b0a7f2",
  bath: "d_3b7a91c0e5d4",
};

export const USERS = [
  { id: "u_matt", name: "Matt", is_admin: true },
  { id: "u_regina", name: "Regina", is_admin: false },
  { id: "u_bad", name: "Bad Terminal", is_admin: false },
  { id: "u_kueche", name: "Küche Tablet", is_admin: false },
];

const HA_PERSONS = [
  { entity_id: "person.matt", name: "Matt", picture: portrait("#3b6fd8", "#7fb2ff"), user_id: "u_matt" },
  { entity_id: "person.regina", name: "Regina", picture: portrait("#d0577f", "#ffb08a"), user_id: "u_regina" },
];

const AREAS = [
  { area_id: "bad", name: "Bad" },
  { area_id: "flur", name: "Flur" },
  { area_id: "kinderzimmer", name: "Kinderzimmer" },
  { area_id: "kueche", name: "Küche" },
  { area_id: "wohnzimmer", name: "Wohnzimmer" },
];

const FUNCTIONS = [
  { key: "cloudless_maestro.plan_edit", domain: "cloudless_maestro", name: { de: "Tagesplan ändern", en: "Edit day plan" }, default: "allow", admin: false },
  { key: "cloudless_mixtape.library_edit", domain: "cloudless_mixtape", name: { de: "Bibliothek bearbeiten", en: "Edit library" }, default: "pin", admin: false },
  { key: "cloudless_mixtape.listen", domain: "cloudless_mixtape", name: { de: "Musik hören", en: "Listen" }, default: "allow", admin: false },
  { key: "cloudless_mixtape.rate", domain: "cloudless_mixtape", name: { de: "Bewerten", en: "Rate" }, default: "allow", admin: false },
  { key: "cloudless_who.manage", domain: "cloudless_who", name: { de: "Einstellungen", en: "Settings" }, default: "deny", admin: true },
  { key: "cloudless_who.room", domain: "cloudless_who", name: { de: "Raum zuordnen", en: "Assign room" }, default: "allow", admin: false },
];

function initialData() {
  return {
    persons: {
      [IDS.matt]: { id: IDS.matt, name: "Matt", ha_person: "person.matt", users: ["u_matt", "u_bad"], admin: true, pin_mode: "functions", picture: null },
      [IDS.regina]: { id: IDS.regina, name: "Regina", ha_person: "person.regina", users: ["u_regina"], admin: false, pin_mode: "functions", picture: null },
      [IDS.guest]: { id: IDS.guest, name: "Kinderzimmer-Gast", ha_person: null, users: [], admin: false, pin_mode: "none", picture: null },
    },
    pins: { [IDS.matt]: "1234", [IDS.regina]: "1234" },
    rights: {
      [IDS.regina]: { "cloudless_mixtape.rate": "pin" },
      [IDS.guest]: { "cloudless_mixtape.library_edit": "deny", "cloudless_maestro.plan_edit": "deny" },
    },
    devices: {
      [IDS.kitchen]: {
        id: IDS.kitchen, name: "Küchen-Tablet", user: "u_kueche", persons: null, default: IDS.regina, main: IDS.matt, return_after: 10,
        pin_valid: null, elevate: true, overlay: null, active: IDS.regina, last_seen: ago(MIN), last_activity: ago(2 * MIN), logins: 1,
      },
      [IDS.bath]: {
        id: IDS.bath, name: "Bad Terminal", user: "u_bad", persons: [IDS.matt, IDS.guest], default: IDS.matt, main: null, return_after: null,
        pin_valid: { mode: "action" }, elevate: null, overlay: "bottom_right", active: IDS.matt, last_seen: ago(3 * 60 * MIN), last_activity: ago(3 * 60 * MIN), logins: 2,
      },
    },
    rooms: {
      kueche: { area: "kueche", person: IDS.regina, source: "manual", since: ago(95 * MIN) },
      bad: { area: "bad", person: null, source: "manual", since: ago(26 * 60 * MIN) },
    },
    settings: { sidebar: false, pin_valid: { mode: "minutes", minutes: 5 }, overlay: "top_right", elevate: false, device_cleanup_days: 180 },
  };
}

function initialLog() {
  const k = IDS.kitchen;
  const b = IDS.bath;
  const old = [];
  // Many older switches, so "load more" has something to do.
  for (let i = 0; i < 230; i += 1) {
    const toMatt = i % 2 === 0;
    old.push({ ts: ago((3 + i * 0.6) * 60 * MIN), kind: "switch", device: i % 3 ? k : b, user: i % 3 ? "u_kueche" : "u_bad", person_from: toMatt ? IDS.regina : IDS.matt, person_to: toMatt ? IDS.matt : IDS.regina });
  }
  old.reverse();
  const recent = [
    { ts: ago(26 * 60 * MIN), kind: "device", device: b, user: "u_bad", detail: "created" },
    { ts: ago(25 * 60 * MIN), kind: "rights", user: "u_matt" },
    { ts: ago(24 * 60 * MIN), kind: "pin_set", person: IDS.regina, user: "u_matt", detail: "admin" },
    { ts: ago(5 * 60 * MIN), kind: "room", area: "kueche", user: "u_regina", person_from: IDS.matt, person_to: IDS.regina },
    { ts: ago(2 * 60 * MIN), kind: "return", device: k, person_from: IDS.regina, person_to: IDS.matt },
    { ts: ago(55 * MIN), kind: "switch", device: k, user: "u_kueche", person_from: IDS.matt, person_to: IDS.regina },
    { ts: ago(40 * MIN), kind: "pin_wrong", device: k, user: "u_kueche", person: IDS.regina },
    { ts: ago(39 * MIN), kind: "unlock", device: k, user: "u_kueche", person: IDS.regina, mode: "minutes" },
    { ts: ago(12 * MIN), kind: "device", device: b, user: "u_matt", detail: "changed" },
  ];
  return [...old, ...recent].map((e, i) => ({ n: i + 1, ...e }));
}

export class FakeWho {
  constructor({ user, device = IDS.kitchen, scene = "" } = {}) {
    this.data = initialData();
    this.log = initialLog();
    this.user = user;
    this.myDevice = device;
    this.notLoaded = false;
    this.failures = {};
    this.lockUntil = {};
    this.unlockState = null;
    this.subs = new Set();
    this.calls = [];
    this.saves = [];
    this.listeners = new Set();
    this.delay = 60;
    if (scene === "locked") {
      this.failures[IDS.regina] = 5;
      this.lockUntil[IDS.regina] = Date.now() + 45000;
    }
    if (scene === "unlocked") this.unlockState = { pid: IDS.regina, mode: "minutes", until: Date.now() + 4 * MIN };
  }

  // --- helpers ----------------------------------------------------------------------------------

  err(code, data) {
    const e = { code: `cloudless_who_${code}`, message: data ? JSON.stringify(data) : code };
    return e;
  }

  invalid(detail) {
    // The contract says the message carries the detail, e.g. "duplicate_person".
    return { code: "cloudless_who_invalid", message: detail };
  }

  addLog(kind, extra) {
    const n = (this.log[this.log.length - 1]?.n || 0) + 1;
    const entry = { n, ts: new Date().toISOString(), kind };
    for (const [key, value] of Object.entries(extra)) if (value !== null && value !== undefined) entry[key] = value;
    this.log.push(entry);
  }

  get device() {
    return this.myDevice ? this.data.devices[this.myDevice] || null : null;
  }

  name(pid) {
    const p = this.data.persons[pid];
    if (!p) return null;
    if (p.ha_person) return HA_PERSONS.find((h) => h.entity_id === p.ha_person)?.name || p.name;
    return p.name;
  }

  picture(pid) {
    const p = this.data.persons[pid];
    if (p?.picture) return p.picture;
    if (!p) return null;
    if (p.ha_person) return HA_PERSONS.find((h) => h.entity_id === p.ha_person)?.picture || null;
    return p.picture;
  }

  lockedUntil(pid) {
    const until = this.lockUntil[pid];
    return until && until > Date.now() ? new Date(until).toISOString() : null;
  }

  public(pid) {
    const p = this.data.persons[pid];
    const hasPin = !!this.data.pins[pid];
    return { id: pid, name: this.name(pid), picture: this.picture(pid), own_picture: !!p.picture, has_pin: hasPin, pin_on_switch: hasPin && p.pin_mode === "login", locked_until: this.lockedUntil(pid) };
  }

  selectable(dev) {
    const allowed = dev?.persons;
    return Object.keys(this.data.persons)
      .filter((p) => allowed == null || allowed.includes(p))
      .sort((a, b) => this.name(a).localeCompare(this.name(b)));
  }

  activePerson() {
    const dev = this.device;
    if (dev && this.data.persons[dev.active]) return dev.active;
    return Object.values(this.data.persons).find((p) => p.users.includes(this.user.id))?.id || null;
  }

  unlocked(pid) {
    const u = this.unlockState;
    if (!u || u.pid !== pid) return null;
    if (u.until && u.until < Date.now()) {
      this.unlockState = null;
      return null;
    }
    return u;
  }

  evaluate(key, consume = false) {
    const fn = FUNCTIONS.find((f) => f.key === key);
    if (!fn) return { result: "deny", reason: "unknown_function" };
    const pid = this.activePerson();
    const person = pid ? this.data.persons[pid] : null;
    if (!person) return fn.admin && !this.user.is_admin ? { result: "deny", reason: "admin_only" } : { result: "allow", reason: "no_person" };
    let result = this.data.rights[pid]?.[key] || fn.default;
    if (person.admin) result = "allow";
    if (result === "deny") return { result: "deny", reason: "denied", person: pid };
    let needsPin = false;
    let reason = "allowed";
    if (fn.admin && !this.user.is_admin) {
      const dev = this.device;
      const elevate = dev && dev.elevate !== null ? dev.elevate : this.data.settings.elevate;
      if (!elevate) return { result: "deny", reason: "ceiling", person: pid };
      needsPin = true;
      reason = "ceiling_pin";
    }
    if (result === "pin" && person.pin_mode === "functions") {
      needsPin = true;
      reason = "pin";
    }
    if (!needsPin) return { result: "allow", reason, person: pid };
    if (!this.data.pins[pid]) return { result: "deny", reason: "no_pin", person: pid };
    const u = this.unlocked(pid);
    if (u) {
      if (consume && u.mode === "action") this.unlockState = null;
      return { result: "allow", reason: "unlocked", person: pid };
    }
    return { result: "pin", reason, person: pid };
  }

  require(key) {
    const c = this.evaluate(key, true);
    if (c.result === "pin") throw this.err("pin_required", { person: c.person });
    if (c.result === "deny") throw this.err("unauthorized", { person: c.person, function: key });
  }

  verify(pid, pin) {
    const until = this.lockedUntil(pid);
    if (until) throw this.err("locked", { until });
    if (this.data.pins[pid] === pin) {
      delete this.failures[pid];
      delete this.lockUntil[pid];
      return;
    }
    const count = (this.failures[pid] || 0) + 1;
    this.failures[pid] = count;
    this.addLog("pin_wrong", { person: pid, device: this.myDevice, user: this.user.id });
    if (count >= 5) {
      const seconds = Math.min(30 * 2 ** (count - 5), 3600);
      this.lockUntil[pid] = Date.now() + seconds * 1000;
      const iso = new Date(this.lockUntil[pid]).toISOString();
      this.addLog("locked", { person: pid, device: this.myDevice, user: this.user.id, until: iso });
      this.changed();
      throw this.err("locked", { until: iso });
    }
    throw this.err("wrong_pin");
  }

  grant(pid) {
    const dev = this.device;
    const pv = (dev && dev.pin_valid) || this.data.settings.pin_valid;
    const until = pv.mode === "action" ? Date.now() + 2 * MIN : pv.mode === "minutes" ? Date.now() + (pv.minutes || 5) * MIN : null;
    this.unlockState = { pid, mode: pv.mode, until };
    this.addLog("unlock", { person: pid, device: this.myDevice, user: this.user.id, mode: pv.mode });
    return this.unlockState;
  }

  snapshot() {
    const dev = this.device;
    const pid = this.activePerson();
    let active = null;
    if (pid) {
      const u = this.unlocked(pid);
      active = { ...this.public(pid), unlocked: !!u, unlocked_until: u?.until ? new Date(u.until).toISOString() : null, unlock_mode: u?.mode || null };
    }
    return {
      device: dev ? { id: dev.id, name: dev.name, overlay: dev.overlay || this.data.settings.overlay, main: dev.main } : null,
      active,
      persons: dev ? this.selectable(dev).map((p) => this.public(p)) : [],
      locked_until: pid ? this.lockedUntil(pid) : null,
      is_admin: !!this.user.is_admin,
      can_manage: this.evaluate("cloudless_who.manage").result,
      rooms: this.roomList().map((r) => ({ area: r.area, name: r.name, person: r.person })),
      room_persons: this.selectable(null).map((p) => this.public(p)),
    };
  }

  changed() {
    const snap = this.snapshot();
    for (const cb of this.subs) setTimeout(() => cb(clone(snap)), 10);
    for (const fn of this.listeners) fn();
  }

  roomList() {
    return Object.values(this.data.rooms)
      .map((r) => ({ area: r.area, name: AREAS.find((a) => a.area_id === r.area)?.name || r.area, person: r.person, source: r.source, since: r.since }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  adminPerson(p) {
    return { ...clone(p), has_pin: !!this.data.pins[p.id], display_name: this.name(p.id), display_picture: this.picture(p.id) };
  }

  config() {
    return {
      persons: Object.values(this.data.persons).map((p) => this.adminPerson(p)),
      rights: clone(this.data.rights),
      rooms: this.roomList(),
      settings: clone(this.data.settings),
      functions: clone(FUNCTIONS),
      ha_persons: clone(HA_PERSONS),
      users: clone(USERS),
      areas: clone(AREAS),
    };
  }

  deviceList() {
    const names = Object.fromEntries(USERS.map((u) => [u.id, u.name]));
    return Object.values(this.data.devices)
      .map((d) => ({ ...clone(d), user_name: names[d.user] || null }))
      .sort((a, b) => (b.last_seen || "").localeCompare(a.last_seen || ""));
  }

  adminCheck() {
    if (!this.user.is_admin) throw this.err("unauthorized");
    const c = this.evaluate("cloudless_who.manage");
    if (c.result === "pin") throw this.err("pin_required", { person: c.person });
    if (c.result === "deny") throw this.err("unauthorized");
  }

  // --- websocket ------------------------------------------------------------------------------

  async handle(msg) {
    this.calls.push(clone(msg));
    await new Promise((r) => setTimeout(r, this.delay));
    if (this.notLoaded) throw { code: "cloudless_who_not_loaded", message: "Cloudless Who is not set up" };
    const type = msg.type.replace("cloudless_who/", "");
    const fn = this[`ws_${type}`];
    if (!fn) throw { code: "unknown_command", message: `Unknown command ${msg.type}` };
    return clone(await fn.call(this, msg));
  }

  async subscribe(cb, msg) {
    this.calls.push(clone(msg));
    await new Promise((r) => setTimeout(r, this.delay));
    if (this.notLoaded) throw { code: "cloudless_who_not_loaded", message: "Cloudless Who is not set up" };
    this.subs.add(cb);
    setTimeout(() => cb(clone(this.snapshot())), 5);
    return async () => {
      this.subs.delete(cb);
    };
  }

  ws_hello() {
    const dev = this.device;
    if (dev) dev.last_seen = new Date().toISOString();
    return this.snapshot();
  }

  ws_switch(msg) {
    const dev = this.device;
    if (!dev) throw this.err("no_device");
    const pid = msg.person;
    if (!this.selectable(dev).includes(pid)) throw this.err("not_selectable");
    const person = this.data.persons[pid];
    const hasPin = !!this.data.pins[pid];
    let verified = false;
    if (hasPin && msg.pin != null) {
      this.verify(pid, String(msg.pin));
      verified = true;
    } else if (hasPin && person.pin_mode === "login" && dev.active !== pid) throw this.err("pin_required", { person: pid });
    if (dev.active !== pid) {
      this.addLog("switch", { device: dev.id, user: this.user.id, person_from: dev.active, person_to: pid });
      dev.active = pid;
      this.unlockState = null;
    }
    if (verified) this.grant(pid);
    this.changed();
    return {};
  }

  ws_unlock(msg) {
    const dev = this.device;
    const pid = this.activePerson();
    if (!dev) throw this.err("no_device");
    if (!pid) throw this.err("unauthorized");
    if (!this.data.pins[pid]) throw this.invalid("no_pin");
    this.verify(pid, String(msg.pin));
    const u = this.grant(pid);
    this.changed();
    return { until: u.until ? new Date(u.until).toISOString() : null, mode: u.mode };
  }

  ws_lock() {
    this.unlockState = null;
    this.changed();
    return {};
  }

  ws_activity() {
    const dev = this.device;
    if (dev) dev.last_activity = new Date().toISOString();
    return {};
  }

  ws_check(msg) {
    return Object.fromEntries(msg.functions.map((k) => [k, this.evaluate(k).result]));
  }

  ws_check_pin(msg) {
    const pid = this.activePerson();
    if (!pid) throw this.err("unauthorized");
    if (!this.data.pins[pid]) throw this.invalid("no_pin");
    this.verify(pid, String(msg.pin));
    return {};
  }

  ws_set_pin(msg) {
    const pid = this.activePerson();
    if (!pid) throw this.err("unauthorized");
    if (this.data.pins[pid]) {
      if (msg.old == null) throw this.err("pin_required", { person: pid });
      this.verify(pid, String(msg.old));
    } else if (this.data.persons[pid].pin_mode === "none") this.data.persons[pid].pin_mode = "login";
    this.data.pins[pid] = String(msg.new);
    this.unlockState = null;
    this.addLog("pin_set", { person: pid, user: this.user.id });
    this.changed();
    return {};
  }

  ws_set_picture(msg) {
    const pid = this.activePerson();
    if (!pid) throw this.err("unauthorized");
    this.data.persons[pid].picture = msg.picture;
    this.changed();
    return {};
  }

  ws_rooms() {
    return this.roomList().map((r) => ({ area: r.area, name: r.name, person: r.person }));
  }

  ws_set_room(msg) {
    const room = this.data.rooms[msg.area];
    if (!room) throw this.invalid("unknown_room");
    if (msg.person !== null && !this.data.persons[msg.person]) throw this.invalid("unknown_person");
    this.require("cloudless_who.room");
    if (room.person === msg.person) return {};
    this.addLog("room", { area: msg.area, user: this.user.id, person_from: room.person, person_to: msg.person });
    room.person = msg.person;
    room.since = new Date().toISOString();
    this.changed();
    return {};
  }

  ws_config() {
    this.adminCheck();
    return this.config();
  }

  ws_save(msg) {
    this.adminCheck();
    this.saves.push(clone(msg));
    const persons = msg.persons;
    const ids = persons.map((p) => p.id);
    if (new Set(ids).size !== ids.length) throw this.invalid("duplicate_person");
    const users = persons.flatMap((p) => p.users);
    if (new Set(users).size !== users.length) throw this.invalid("user_twice");
    if (persons.length && !persons.some((p) => p.admin)) throw this.invalid("no_admin");
    if (msg.rooms.some((a) => !AREAS.some((x) => x.area_id === a))) throw this.invalid("unknown_room");
    const before = this.data.persons;
    this.data.persons = Object.fromEntries(persons.map((p) => [p.id, clone(p)]));
    const removed = Object.keys(before).filter((id) => !this.data.persons[id]);
    for (const id of removed) delete this.data.pins[id];
    this.data.rights = Object.fromEntries(Object.entries(msg.rights).filter(([pid, l]) => this.data.persons[pid] && Object.keys(l).length));
    this.data.rooms = Object.fromEntries(msg.rooms.map((a) => [a, this.data.rooms[a] || { area: a, person: null, source: "manual", since: new Date().toISOString() }]));
    this.data.settings = clone(msg.settings);
    for (const dev of Object.values(this.data.devices)) {
      if (dev.persons) dev.persons = dev.persons.filter((p) => this.data.persons[p]);
      for (const key of ["default", "main"]) if (!this.data.persons[dev[key]]) dev[key] = null;
      if (!this.data.persons[dev.active]) dev.active = dev.default;
    }
    for (const room of Object.values(this.data.rooms)) if (!this.data.persons[room.person]) room.person = null;
    this.addLog("persons", { user: this.user.id, removed: removed.length ? removed : null });
    this.changed();
    return this.config();
  }

  ws_admin_set_pin(msg) {
    this.adminCheck();
    if (!this.data.persons[msg.person]) throw this.invalid("unknown_person");
    if (msg.pin) this.data.pins[msg.person] = String(msg.pin);
    else delete this.data.pins[msg.person];
    delete this.failures[msg.person];
    delete this.lockUntil[msg.person];
    this.addLog("pin_set", { person: msg.person, user: this.user.id, detail: msg.pin ? "admin" : "removed" });
    this.changed();
    return {};
  }

  ws_devices() {
    this.adminCheck();
    return this.deviceList();
  }

  ws_device_update(msg) {
    this.adminCheck();
    const dev = this.data.devices[msg.device];
    if (!dev) throw this.invalid("unknown_device");
    Object.assign(dev, clone(msg.fields));
    this.addLog("device", { device: dev.id, user: this.user.id, detail: "changed" });
    this.changed();
    return this.deviceList();
  }

  ws_device_delete(msg) {
    this.adminCheck();
    if (!this.data.devices[msg.device]) throw this.invalid("unknown_device");
    delete this.data.devices[msg.device];
    if (this.myDevice === msg.device) this.myDevice = null;
    this.addLog("device", { device: msg.device, user: this.user.id, detail: "deleted" });
    this.changed();
    return this.deviceList();
  }

  ws_log(msg) {
    this.adminCheck();
    const limit = msg.limit || 200;
    const list = msg.before == null ? this.log : this.log.filter((e) => e.n < msg.before);
    return list.slice(-limit).reverse();
  }

  ws_export() {
    this.adminCheck();
    return {
      domain: "cloudless_who",
      version: 1,
      exported: new Date().toISOString(),
      persons: Object.values(this.data.persons).map((p) => this.adminPerson(p)),
      rights: this.data.rights,
      devices: Object.values(this.data.devices),
      rooms: Object.values(this.data.rooms),
      settings: this.data.settings,
      functions: FUNCTIONS,
    };
  }
}

/** A mock hass with Who's fake backend behind callWS and the connection. */
export function makeHass({ lang = "de", dark = false, admin = false, device = IDS.kitchen, scene = "" } = {}) {
  const user = admin ? { id: "u_matt", name: "Matt", is_admin: true } : { id: "u_kueche", name: "Küche Tablet", is_admin: false };
  const who = new FakeWho({ user, device, scene });
  if (scene === "notloaded") who.notLoaded = true;
  if (scene === "roompin") who.data.rights[IDS.regina] = { ...who.data.rights[IDS.regina], "cloudless_who.room": "pin" };
  if (scene === "panelpin") {
    who.data.persons[IDS.regina].admin = false;
    who.data.rights[IDS.regina] = { ...who.data.rights[IDS.regina], "cloudless_who.manage": "pin" };
  }
  const events = {};
  const connection = {
    sendMessagePromise: (msg) => who.handle(msg),
    subscribeMessage: (cb, msg) => who.subscribe(cb, msg),
    addEventListener: (type, fn) => {
      (events[type] = events[type] || new Set()).add(fn);
    },
    removeEventListener: (type, fn) => events[type]?.delete(fn),
    fire: (type) => (events[type] || new Set()).forEach((fn) => fn(connection)),
  };
  const states = {};
  for (const h of HA_PERSONS) states[h.entity_id] = { entity_id: h.entity_id, state: "home", attributes: { friendly_name: h.name, entity_picture: h.picture, user_id: h.user_id } };
  const entities = {};
  const hass = {
    language: lang,
    locale: { language: lang, number_format: "language", time_format: "24" },
    themes: { darkMode: dark },
    user: { ...user },
    states,
    entities,
    areas: Object.fromEntries(AREAS.map((a) => [a.area_id, { area_id: a.area_id, name: a.name }])),
    panels: {
      lovelace: { component_name: "lovelace", url_path: "lovelace" },
      "dashboard-tablet": { component_name: "lovelace", url_path: "dashboard-tablet" },
      config: { component_name: "config", url_path: "config" },
      "developer-tools": { component_name: "developer-tools", url_path: "developer-tools" },
      "cloudless-who": { component_name: "custom", url_path: "cloudless-who" },
    },
    callWS: (msg) => who.handle(msg),
    // Uploads end here; the page then asks for an address that does not exist.
    fetchWithAuth: async (_path, init) => {
      window.uploaded = init.body.get("file");
      return new Response(JSON.stringify({ id: "0".repeat(32) }), { status: 200 });
    },
    connection,
  };
  // Room entities, so a room card notices changes through the states, as in HA.
  const syncRooms = () => {
    for (const r of who.roomList()) {
      const id = `select.${r.area}_person`;
      entities[id] = { entity_id: id, platform: "cloudless_who" };
      states[id] = { entity_id: id, state: r.person ? who.name(r.person) : "Niemand", attributes: {} };
    }
  };
  syncRooms();
  who.listeners.add(syncRooms);
  /** Drop the socket: subscriptions die, then the connection reports "ready" again. */
  who.reconnect = () => {
    who.subs.clear();
    setTimeout(() => connection.fire("ready"), 50);
  };
  return { hass, who };
}

/** Put a <home-assistant> element with `hass` into the page, as HA has it. */
export function mountHomeAssistant(hass) {
  let el = document.querySelector("home-assistant");
  if (!el) {
    el = document.createElement("home-assistant");
    el.style.display = "none";
    document.body.appendChild(el);
  }
  el.hass = hass;
  return el;
}

export const HARNESS_CSS = `
  :root.light { --primary-background-color: #fafafa; --card-background-color: #ffffff; --ha-card-background: #ffffff; --primary-text-color: #212121;
    --secondary-text-color: #727272; --divider-color: rgba(0, 0, 0, .12); --primary-color: #009ac7; --text-primary-color: #ffffff;
    --app-header-background-color: #fafafa; --app-header-text-color: #212121; --error-color: #db4437; --success-color: #43a047; --warning-color: #ffa600;
    --header-height: 56px; color-scheme: light; }
  :root.dark { --primary-background-color: #111111; --card-background-color: #1c1c1c; --ha-card-background: #1c1c1c; --primary-text-color: #e1e1e1;
    --secondary-text-color: #9b9b9b; --divider-color: rgba(225, 225, 225, .12); --primary-color: #009ac7; --text-primary-color: #ffffff;
    --app-header-background-color: #111111; --app-header-text-color: #e1e1e1; --error-color: #ef5350; --success-color: #66bb6a; --warning-color: #ffa600;
    --ha-dialog-surface-background: #262626; --header-height: 56px; color-scheme: dark; }
  html, body { margin: 0; min-height: 100%; font-family: Roboto, "Segoe UI", system-ui, sans-serif; background: var(--primary-background-color); color: var(--primary-text-color); }
`;

/** A plain ha-card for pages outside HA. */
export function defineHaCard() {
  if (customElements.get("ha-card")) return;
  customElements.define(
    "ha-card",
    class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: "open" }).innerHTML = `<style>:host{display:block;border-radius:var(--ha-card-border-radius,12px);
          border:1px solid var(--divider-color);background:var(--ha-card-background,var(--card-background-color));color:var(--primary-text-color)}</style><slot></slot>`;
      }
    },
  );
}
