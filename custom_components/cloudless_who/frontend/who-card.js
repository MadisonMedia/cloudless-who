// The Who card, its editor and the embeddable <cloudless-who-switcher>.

const CARD_TYPE = "cloudless-who-card";
const EDITOR_TYPE = "cloudless-who-card-editor";
const SWITCHER_TYPE = "cloudless-who-switcher";
const WS = "cloudless_who";
const DEFAULTS = { target: "device", area: "", layout: "row", show_names: true };

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TYPE)) {
  window.customCards.push({
    type: CARD_TYPE,
    name: "Cloudless Who",
    description: "Wer ist da? Person dieses Geräts oder eines Raums wählen. / Who is here? Choose the person of this device or of a room.",
    preview: true,
    documentationURL: "https://github.com/MadisonMedia/cloudless-who",
  });
}

const S = await import(new URL(`./who-shared.js${new URL(import.meta.url).search}`, import.meta.url).href);

const STR = {
  de: {
    loading: "Who wird geladen …",
    noDevice: "Diese Verbindung ist bei Who nicht als Gerät angemeldet.",
    noPersons: "An diesem Gerät ist keine Person wählbar.",
    noArea: "Wähle in der Kartenkonfiguration einen Raum.",
    notRoom: "„{area}“ ist kein Raum von Who. Schalte den Bereich auf der Who-Seite unter Räume ein.",
    error: "Keine Verbindung zu Cloudless Who.",
    room: "Raum",
    device: "Dieses Gerät",
    lockedPin: "Mit PIN freischalten",
    unlocked: "freigeschaltet",
    settings: "Who-Einstellungen",
    other: "Andere Person",
  },
  en: {
    loading: "Loading Who …",
    noDevice: "This connection is not signed in to Who as a device.",
    noPersons: "No person can be chosen on this device.",
    noArea: "Choose a room in the card configuration.",
    notRoom: "“{area}” is not a Who room. Turn the area on under Rooms on the Who page.",
    error: "No connection to Cloudless Who.",
    room: "Room",
    device: "This device",
    lockedPin: "Unlock with PIN",
    unlocked: "unlocked",
    settings: "Who settings",
    other: "Another person",
  },
};

const EDITOR_STR = {
  de: {
    target: "Ziel",
    target_device: "Person dieses Geräts",
    target_room: "Person eines Raums",
    area: "Raum",
    layout: "Darstellung",
    layout_row: "Alle Personen nebeneinander",
    layout_compact: "Kompakt: Bild und Name, Liste beim Tippen",
    show_names: "Namen zeigen",
    noRooms: "Noch keine Räume. Schalte Bereiche auf der Who-Seite unter Räume ein.",
  },
  en: {
    target: "Target",
    target_device: "Person of this device",
    target_room: "Person of a room",
    area: "Room",
    layout: "Layout",
    layout_row: "All persons side by side",
    layout_compact: "Compact: picture and name, list on tap",
    show_names: "Show names",
    noRooms: "No rooms yet. Turn areas on under Rooms on the Who page.",
  },
};

/** window.cloudlessWho, once the overlay module has set it up; null if it never comes. */
function whoApi() {
  if (window.cloudlessWho) return Promise.resolve(window.cloudlessWho);
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      if (window.cloudlessWho) resolve(window.cloudlessWho);
      else if (Date.now() - started > 15000) resolve(null);
      else setTimeout(tick, 200);
    };
    tick();
  });
}

const CARD_CSS = `
:host { display: block; }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
ha-card { height: 100%; overflow: hidden; }
${S.AVATAR_CSS}
.card { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px; }
.head { display: flex; align-items: center; gap: 8px; min-height: 34px; }
.head .ic { display: flex; color: var(--secondary-text-color); }
.head .title { flex: 1; min-width: 0; font-size: 15px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ibtn { width: 36px; height: 36px; flex: none; border-radius: 50%; border: 0; background: transparent; color: var(--secondary-text-color);
  display: flex; align-items: center; justify-content: center; }
.ibtn:hover { background: color-mix(in srgb, var(--primary-text-color) 7%, transparent); color: var(--primary-text-color); }
.chip { height: 30px; flex: none; border-radius: 15px; border: 0; padding: 0 11px 0 9px; display: inline-flex; gap: 6px; align-items: center;
  font-size: 12.5px; font-weight: 500; background: color-mix(in srgb, var(--primary-color, #03a9f4) 15%, transparent); color: var(--primary-text-color); }
.chip svg { color: var(--primary-color, #03a9f4); }
.people { display: flex; flex-wrap: wrap; gap: 6px 4px; }
.pp { position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px; width: 78px; padding: 4px 2px 4px; border: 0;
  background: transparent; border-radius: 16px; transition: background .12s, opacity .12s; }
.people.nonames .pp { width: 64px; }
.pp:hover { background: color-mix(in srgb, var(--primary-text-color) 5%, transparent); }
.pp:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
.pp .ring { position: relative; padding: 3px; border-radius: 50%; transition: box-shadow .15s; }
.pp.sel .ring { box-shadow: inset 0 0 0 2.5px var(--primary-color, #03a9f4); }
.pp .nm { font-size: 13px; line-height: 1.25; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--secondary-text-color); }
.pp.sel .nm { color: var(--primary-text-color); font-weight: 500; }
.pp.busy { opacity: .5; pointer-events: none; }
.mark { position: absolute; right: 0; bottom: 0; width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--ha-card-background, var(--card-background-color, #fff)); color: var(--secondary-text-color);
  box-shadow: 0 0 0 1px var(--divider-color, rgba(0,0,0,.12)); }
.pp.sel .mark { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); box-shadow: 0 0 0 2px var(--ha-card-background, var(--card-background-color, #fff)); }
.compact { display: flex; align-items: center; gap: 4px; height: 100%; min-height: 56px; padding: 0 6px 0 0; }
.compact .main { flex: 1; min-width: 0; height: 100%; min-height: 56px; display: flex; align-items: center; gap: 12px; border: 0; background: transparent;
  padding: 8px 8px 8px 12px; text-align: left; border-radius: var(--ha-card-border-radius, 12px); }
.compact .main:hover { background: color-mix(in srgb, var(--primary-text-color) 4%, transparent); }
.compact .main:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
.compact .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.compact .nm { font-size: 15px; font-weight: 500; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.compact .sub { font-size: 12.5px; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: flex; align-items: center; gap: 4px; }
.compact .sub svg { flex: none; color: var(--primary-color, #03a9f4); }
.compact .chev { color: var(--secondary-text-color); display: flex; }
.compact .av { position: relative; display: flex; }
.compact .busy { opacity: .5; }
.msg { padding: 14px 16px; display: flex; gap: 12px; align-items: center; color: var(--secondary-text-color); font-size: 14px; line-height: 1.45; min-height: 56px; }
.msg svg { flex: none; }
.skel { display: flex; gap: 14px; padding: 16px; align-items: center; }
.skel span { width: 48px; height: 48px; border-radius: 50%; background: color-mix(in srgb, var(--primary-text-color) 7%, transparent); }
`;

// ---------------------------------------------------------------------------------------------

class WhoCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    S.hideBrokenImages(this.shadowRoot);
    this._cfg = { ...DEFAULTS };
    this._snap = null;
    this._status = "connecting";
    this._rooms = null;
    this._roomsError = null;
    this._roomSig = "";
    this._busy = null;
    this._unsub = null;
    this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TYPE);
  }

  static getStubConfig() {
    return { target: "device", layout: "row", show_names: true };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const cfg = { ...DEFAULTS, ...config };
    if (!["device", "room"].includes(cfg.target)) cfg.target = "device";
    if (!["row", "compact"].includes(cfg.layout)) cfg.layout = "row";
    cfg.show_names = cfg.show_names !== false;
    cfg.area = cfg.area || "";
    const old = this._cfg;
    this._cfg = cfg;
    if (cfg.target === "room" && (old.target !== "room" || old.area !== cfg.area)) this._loadRooms();
    this._render();
  }

  set hass(hass) {
    const prev = this._hass;
    this._hass = hass;
    if (!prev) {
      this._attach();
      if (this._cfg.target === "room") this._loadRooms();
      this._render();
      return;
    }
    if (this._cfg.target === "room") {
      const sig = this._roomSignature(hass);
      if (sig !== this._roomSig) {
        this._roomSig = sig;
        this._loadRooms();
      }
    }
    if (S.lang(prev) !== S.lang(hass)) this._render();
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    if (this._hass) this._attach();
  }

  disconnectedCallback() {
    if (this._unsub) this._unsub();
    this._unsub = null;
  }

  getCardSize() {
    return this._cfg.layout === "compact" ? 1 : 3;
  }

  getGridOptions() {
    return this._cfg.layout === "compact"
      ? { columns: 6, rows: 1, min_columns: 4, min_rows: 1 }
      : { columns: 12, rows: "auto", min_columns: 4 };
  }

  // --- data ------------------------------------------------------------------------------------

  async _attach() {
    if (this._unsub || this._attaching) return;
    this._attaching = true;
    const api = await whoApi();
    this._attaching = false;
    if (!this.isConnected || this._unsub) return;
    if (!api) {
      this._status = "not_loaded";
      this._render();
      return;
    }
    this._unsub = api.subscribe((snap, status) => {
      this._snap = snap;
      this._status = status;
      if (this._cfg.target === "room") {
        // The snapshot carries the rooms; older backends need the extra call.
        if (snap?.rooms) this._rooms = snap.rooms;
        else this._loadRooms();
      }
      this._render();
    });
  }

  /** States of Who's room entities; a change means a room got a new person. */
  _roomSignature(hass) {
    const ents = hass?.entities || {};
    return Object.keys(ents)
      .filter((id) => id.startsWith("select.") && ents[id]?.platform === WS)
      .map((id) => `${id}=${hass.states?.[id]?.state}`)
      .join("|");
  }

  _loadRooms() {
    if (!this._hass || this._roomsLoading) {
      this._roomsAgain = !!this._roomsLoading;
      return;
    }
    this._roomsLoading = true;
    this._hass
      .callWS({ type: `${WS}/rooms` })
      .then(
        (rooms) => {
          this._rooms = rooms || [];
          this._roomsError = null;
        },
        (err) => {
          this._roomsError = S.whoError(err).code;
        },
      )
      .finally(() => {
        this._roomsLoading = false;
        if (this._roomsAgain) {
          this._roomsAgain = false;
          this._loadRooms();
        }
        this._render();
      });
  }

  get _room() {
    return (this._rooms || []).find((r) => r.area === this._cfg.area) || null;
  }

  // --- actions ---------------------------------------------------------------------------------

  async _click(ev) {
    const el = ev.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const api = window.cloudlessWho;
    const act = el.dataset.act;
    if (act === "settings") api?.openSettings();
    else if (act === "unlock") api?.unlock();
    else if (act === "lock") api?.lock();
    else if (act === "own") api?.own(el);
    else if (act === "pick") {
      const id = el.dataset.id === "" ? null : el.dataset.id;
      if (this._cfg.target === "room") this._setRoom(id);
      else this._switch(id);
    } else if (act === "list") {
      if (this._cfg.target === "room") {
        const persons = this._snap?.room_persons || this._snap?.persons || [];
        const picked = await S.pickPerson({
          hass: this._hass,
          persons,
          activeId: this._room?.person ?? null,
          anchor: el,
          title: this._room?.name || STR[S.lang(this._hass)].room,
          nobody: true,
        });
        if (picked && "person" in picked) this._setRoom(picked.person);
      } else api?.choose(el);
    }
  }

  async _switch(pid) {
    const api = window.cloudlessWho;
    if (!api || !pid || this._busy) return;
    this._busy = pid;
    this._render();
    try {
      await api.switch(pid);
    } finally {
      this._busy = null;
      this._render();
    }
  }

  async _setRoom(pid) {
    const room = this._room;
    if (!room || this._busy || room.person === pid) return;
    const run = () => this._hass.callWS({ type: `${WS}/set_room`, area: room.area, person: pid });
    const before = room.person;
    this._busy = pid ?? "none";
    room.person = pid;
    this._render();
    try {
      try {
        await run();
      } catch (err) {
        const e = S.whoError(err);
        if (e.code !== "pin_required" || !window.cloudlessWho) throw err;
        if (!(await window.cloudlessWho.unlock())) throw null;
        await run();
      }
    } catch (err) {
      room.person = before;
      if (err) S.toast(S.errorText(this._hass, err), true);
    } finally {
      this._busy = null;
      this._render();
      this._loadRooms();
    }
  }

  // --- rendering -------------------------------------------------------------------------------

  _message(icon, text) {
    return `<div class="msg">${S.svg(icon, 22)}<span>${S.esc(text)}</span></div>`;
  }

  _render() {
    if (!this._hass) return;
    const hass = this._hass;
    const s = STR[S.lang(hass)];
    const cfg = this._cfg;
    const snap = this._snap;
    let body = "";
    if (this._status === "connecting" && !snap) body = `<div class="skel" aria-label="${S.esc(s.loading)}"><span></span><span></span><span></span></div>`;
    else if (this._status === "not_loaded" || this._roomsError === "not_loaded") body = this._message("info", S.tr(hass).errors.not_loaded);
    else if (this._status === "error" || !snap) body = this._message("alert", s.error);
    else if (cfg.target === "room") body = this._renderRoom(s);
    else body = this._renderDevice(s);
    this.shadowRoot.innerHTML = `<style>${CARD_CSS}</style><ha-card>${body}</ha-card>`;
  }

  _gear(s) {
    const snap = this._snap;
    if (!snap?.is_admin || snap.can_manage === "deny") return "";
    return `<button class="ibtn" data-act="settings" title="${S.esc(s.settings)}" aria-label="${S.esc(s.settings)}">${S.svg("gear", 20, 1.7)}</button>`;
  }

  _tiles(items, selected) {
    const names = this._cfg.show_names;
    const size = names ? 56 : 52;
    return `<div class="people ${names ? "" : "nonames"}" role="radiogroup">${items
      .map((p) => {
        const id = p ? p.id : null;
        const sel = id === selected;
        const busy = this._busy && this._busy === (id ?? "none");
        const name = p ? p.name : S.tr(this._hass).nobody;
        const mark = sel ? S.svg("check", 12, 3) : p?.pin_on_switch ? S.svg("lock", 12, 2.4) : "";
        return `<button class="pp ${sel ? "sel" : ""} ${busy ? "busy" : ""}" data-act="pick" data-id="${S.esc(id ?? "")}" role="radio"
          aria-checked="${sel}" aria-label="${S.esc(name)}" title="${S.esc(name)}">
          <span class="ring">${S.avatar(p, size)}${mark ? `<span class="mark">${mark}</span>` : ""}</span>
          ${names ? `<span class="nm">${S.esc(name)}</span>` : ""}</button>`;
      })
      .join("")}</div>`;
  }

  _renderDevice(s) {
    const hass = this._hass;
    const snap = this._snap;
    if (!snap.device) return this._message("info", s.noDevice);
    if (!(snap.persons || []).length) return this._message("users", s.noPersons);
    const active = snap.active;
    const t = S.tr(hass);
    let lockBtn = "";
    if (active?.has_pin) {
      lockBtn = active.unlocked
        ? `<button class="chip" data-act="lock" title="${S.esc(t.lock)}">${S.svg("unlock", 15, 2.2)}<span>${S.esc(S.unlockText(hass, active))}</span></button>`
        : `<button class="ibtn" data-act="unlock" title="${S.esc(s.lockedPin)}" aria-label="${S.esc(s.lockedPin)}">${S.svg("lock", 19, 1.8)}</button>`;
    }
    if (active) {
      const label = S.esc(t.own);
      lockBtn += `<button class="ibtn" data-act="own" title="${label}" aria-label="${label}" aria-haspopup="menu">${S.svg("user", 19, 1.8)}</button>`;
    }
    if (this._cfg.layout === "compact") {
      const sub = active?.unlocked
        ? `${S.svg("unlock", 13, 2.2)}<span>${S.esc(S.unlockText(hass, active))}</span>`
        : `<span>${S.esc(snap.device.name)}</span>`;
      return `<div class="compact">
        <button class="main ${this._busy ? "busy" : ""}" data-act="list" aria-haspopup="menu" aria-label="${S.esc(t.choose)}">
          <span class="av">${S.avatar(active, 40)}</span>
          <span class="txt"><span class="nm">${S.esc(active?.name || t.nobody)}</span><span class="sub">${sub}</span></span>
          <span class="chev">${S.svg("chevDown", 18)}</span>
        </button>${this._gear(s)}</div>`;
    }
    return `<div class="card">
      <div class="head"><span class="ic">${S.svg("tablet", 18)}</span><span class="title">${S.esc(snap.device.name)}</span>${lockBtn}${this._gear(s)}</div>
      ${this._tiles(snap.persons, active?.id ?? null)}
    </div>`;
  }

  _renderRoom(s) {
    const hass = this._hass;
    const cfg = this._cfg;
    if (!cfg.area) return this._message("room", s.noArea);
    if (this._rooms === null) return `<div class="skel" aria-label="${S.esc(s.loading)}"><span></span><span></span><span></span></div>`;
    const room = this._room;
    if (!room) {
      const area = hass.areas?.[cfg.area]?.name || cfg.area;
      return this._message("room", S.fmt(s.notRoom, { area }));
    }
    const persons = this._snap?.room_persons || this._snap?.persons || [];
    const t = S.tr(hass);
    // Fallback for older snapshots without room_persons: the room entity still knows the name.
    const state = hass.states?.[`select.${room.area}_person`]?.state;
    const stateName = state && !["unknown", "unavailable"].includes(state) ? state : null;
    const current = room.person ? persons.find((p) => p.id === room.person) || { id: room.person, name: stateName || s.other } : null;
    if (cfg.layout === "compact") {
      return `<div class="compact">
        <button class="main ${this._busy ? "busy" : ""}" data-act="list" aria-haspopup="menu" aria-label="${S.esc(t.choose)}">
          <span class="av">${S.avatar(current, 40)}</span>
          <span class="txt"><span class="nm">${S.esc(current?.name || t.nobody)}</span><span class="sub"><span>${S.esc(room.name)}</span></span></span>
          <span class="chev">${S.svg("chevDown", 18)}</span>
        </button>${this._gear(s)}</div>`;
    }
    const items = [null, ...persons];
    if (current && !persons.some((p) => p.id === current.id)) items.push(current);
    return `<div class="card">
      <div class="head"><span class="ic">${S.svg("room", 18)}</span><span class="title">${S.esc(room.name)}</span>${this._gear(s)}</div>
      ${this._tiles(items, room.person ?? null)}
    </div>`;
  }
}

// ---------------------------------------------------------------------------------------------

const SWITCHER_CSS = `
:host { display: inline-flex; vertical-align: middle; }
:host([hidden]) { display: none; }
:host([shape="square"]) { --who-avatar-radius: 10px; }
:host([shape="square"]) button { border-radius: 13px; }
${S.AVATAR_CSS}
button { display: inline-flex; align-items: center; gap: 8px; height: var(--who-h, 40px); padding: 0 8px 0 3px; border: 0; border-radius: 999px;
  background: color-mix(in srgb, var(--primary-text-color, #212121) 6%, transparent); color: var(--primary-text-color, #212121); cursor: pointer;
  font-family: inherit; font-size: var(--who-fs, 14px); font-weight: 500; max-width: 100%; -webkit-tap-highlight-color: transparent; transition: background .12s; }
button:hover { background: color-mix(in srgb, var(--primary-text-color, #212121) 10%, transparent); }
button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
.nm { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chev { display: flex; color: var(--secondary-text-color, #727272); margin-left: -2px; }
.av { position: relative; display: flex; }
.badge { position: absolute; right: -2px; bottom: -2px; width: 14px; height: 14px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); box-shadow: 0 0 0 1.5px var(--card-background-color, #fff); }
`;

class WhoSwitcher extends HTMLElement {
  static get observedAttributes() {
    return ["size"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    S.hideBrokenImages(this.shadowRoot);
    this._snap = null;
    this.hidden = true;
    this.shadowRoot.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (b) window.cloudlessWho?.choose(b);
    });
  }

  attributeChangedCallback() {
    this._render();
  }

  async connectedCallback() {
    if (this._unsub || this._attaching) return;
    this._attaching = true;
    const api = await whoApi();
    this._attaching = false;
    if (!api || !this.isConnected || this._unsub) return;
    this._unsub = api.subscribe((snap) => {
      this._snap = snap;
      this._render();
    });
  }

  disconnectedCallback() {
    if (this._unsub) this._unsub();
    this._unsub = null;
  }

  _render() {
    const snap = this._snap;
    if (!snap?.device || !(snap.persons || []).length) {
      this.hidden = true;
      return;
    }
    this.hidden = false;
    const small = this.getAttribute("size") === "small";
    const active = snap.active;
    const t = S.tr(S.getHass());
    const name = active?.name || t.nobody;
    const size = small ? 26 : 34;
    this.style.setProperty("--who-h", `${size + 6}px`);
    this.style.setProperty("--who-fs", small ? "13px" : "14px");
    this.shadowRoot.innerHTML = `<style>${SWITCHER_CSS}</style>
      <button aria-haspopup="menu" aria-label="${S.esc(`${name} · ${t.choose}`)}" title="${S.esc(t.choose)}">
        <span class="av">${S.avatar(active, size)}${active?.unlocked ? `<span class="badge">${S.svg("unlock", 9, 2.8)}</span>` : ""}</span>
        <span class="nm">${S.esc(name)}</span><span class="chev">${S.svg("chevDown", small ? 14 : 16, 2)}</span>
      </button>`;
  }
}

// ---------------------------------------------------------------------------------------------

class WhoCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._rooms = null;
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._rooms === null) {
      this._rooms = [];
      hass
        .callWS({ type: `${WS}/rooms` })
        .then((rooms) => {
          this._rooms = rooms || [];
          this._render();
        })
        .catch(() => {
          this._rooms = [];
          this._render();
        });
    }
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  _schema() {
    const s = EDITOR_STR[S.lang(this._hass)];
    const cfg = { ...DEFAULTS, ...this._config };
    const sel = (key, values) => ({ select: { mode: "list", options: values.map((v) => ({ value: v, label: s[`${key}_${v}`] })) } });
    const rooms = (this._rooms || []).map((r) => ({ value: r.area, label: r.name }));
    const area = rooms.length ? { select: { mode: "dropdown", options: rooms } } : { area: {} };
    return [
      { name: "target", selector: sel("target", ["device", "room"]) },
      ...(cfg.target === "room" ? [{ name: "area", required: true, selector: area }] : []),
      { name: "layout", selector: sel("layout", ["row", "compact"]) },
      { name: "show_names", selector: { boolean: {} } },
    ];
  }

  _render() {
    if (!this._hass) return;
    const s = EDITOR_STR[S.lang(this._hass)];
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (sch) => EDITOR_STR[S.lang(this._hass)][sch.name] || sch.name;
      this._form.addEventListener("value-changed", (ev) => {
        const value = { ...ev.detail.value };
        if (value.target !== "room") delete value.area;
        for (const k of Object.keys(value)) if (value[k] === "" || value[k] === undefined || value[k] === null) delete value[k];
        this._config = { type: this._config.type || `custom:${CARD_TYPE}`, ...value };
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    const cfg = { ...DEFAULTS, ...this._config };
    let note = this.querySelector("p.who-note");
    const wantNote = cfg.target === "room" && this._rooms && !this._rooms.length;
    if (wantNote && !note) {
      note = document.createElement("p");
      note.className = "who-note";
      note.style.cssText = "color:var(--secondary-text-color);margin:0 0 12px;font-size:14px;line-height:1.45";
      this.insertBefore(note, this._form);
    }
    if (note) {
      note.textContent = s.noRooms;
      note.hidden = !wantNote;
    }
    this._form.hass = this._hass;
    this._form.data = cfg;
    this._form.schema = this._schema();
  }
}

// ---------------------------------------------------------------------------------------------

if (!customElements.get(SWITCHER_TYPE)) customElements.define(SWITCHER_TYPE, WhoSwitcher);
if (!customElements.get(EDITOR_TYPE)) customElements.define(EDITOR_TYPE, WhoCardEditor);
if (!customElements.get(CARD_TYPE)) customElements.define(CARD_TYPE, WhoCard);
