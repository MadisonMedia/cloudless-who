// Loaded on every page: sets up window.cloudlessWho and shows the active person in a corner of dashboards.

const GUARD = "__cloudlessWhoOverlay";
const WS = "cloudless_who";
const ACTIVITY_MS = 60000;
// Panel components that count as dashboards.
const DASHBOARDS = ["lovelace", "home"];

if (!window[GUARD]) {
  window[GUARD] = true;
  setup();
}

function setup() {
  const sharedUrl = new URL(`./who-shared.js${new URL(import.meta.url).search}`, import.meta.url).href;
  let S = null;
  const sharedReady = import(sharedUrl).then((mod) => {
    S = mod;
    return mod;
  });

  const state = {
    conn: null,
    snap: null,
    status: "connecting", // connecting | ready | not_loaded | error
    unsub: null,
    gen: 0,
    retry: null,
    retryDelay: 5000,
    lastActivity: 0,
  };
  const listeners = new Set();
  let resolveReady;
  const ready = new Promise((resolve) => {
    resolveReady = resolve;
  });

  // ---- public object ---------------------------------------------------------------------------

  const api = {
    version: 1,
    ready,
    get active() {
      return state.snap?.active ?? null;
    },
    get snapshot() {
      return state.snap;
    },
    get status() {
      return state.status;
    },
    /** cb(snapshot, status) now and after every change; returns a function that ends it. */
    subscribe(cb) {
      listeners.add(cb);
      if (state.snap || state.status !== "connecting") {
        queueMicrotask(() => {
          if (listeners.has(cb)) safeCall(cb);
        });
      }
      return () => listeners.delete(cb);
    },
    switch: (personId) => switchTo(personId),
    unlock: () => unlock(),
    /** Set or change the PIN of the active person. */
    setPin: () => setPin(),
    /** Choose or upload the picture of the active person. */
    setPicture: () => setPicture(),
    /** Open a small menu with PIN and picture of the active person next to `anchor`. */
    own: (anchor) => own(anchor),
    lock: () => call({ type: `${WS}/lock` }).then(() => true, () => false),
    check: (functions) => call({ type: `${WS}/check`, functions: [...functions] }),
    openSettings: () => sharedReady.then((s) => s.navigate(s.PANEL_PATH)),
    /** Open the list of selectable persons next to `anchor`. */
    choose: (anchor) => choose(anchor),
  };
  window.cloudlessWho = api;

  function safeCall(cb) {
    try {
      cb(state.snap, state.status);
    } catch (err) {
      console.error("Cloudless Who: error in a subscriber", err);
    }
  }

  function notify() {
    for (const cb of [...listeners]) safeCall(cb);
    try {
      render();
    } catch (err) {
      console.error("Cloudless Who: overlay failed", err);
    }
  }

  function setSnap(snap) {
    state.snap = snap;
    state.status = "ready";
    state.retryDelay = 5000;
    resolveReady(snap);
    notify();
  }

  function setStatus(status) {
    if (status !== "ready") state.snap = null;
    state.status = status;
    if (status !== "connecting") resolveReady(null);
    notify();
  }

  // ---- connection ------------------------------------------------------------------------------

  async function call(msg) {
    if (!state.conn) {
      await sharedReady;
      await S.waitForHass();
      if (!state.conn) attach(S.getHass().connection);
    }
    return state.conn.sendMessagePromise(msg);
  }

  function attach(conn) {
    if (state.conn === conn) return;
    if (state.conn) state.conn.removeEventListener?.("ready", onReconnect);
    state.conn = conn;
    state.unsub = null;
    conn.addEventListener?.("ready", onReconnect);
    start();
  }

  function onReconnect() {
    // The old subscription died with the old socket; do not unsubscribe it, its ID may be reused.
    state.unsub = null;
    start();
  }

  async function start() {
    const conn = state.conn;
    const gen = ++state.gen;
    clearTimeout(state.retry);
    try {
      const snap = await conn.sendMessagePromise({
        type: `${WS}/hello`,
        client_id: S.clientId(),
        name: S.deviceName(S.lang(S.getHass())),
      });
      if (gen !== state.gen) return;
      setSnap(snap);
      const unsub = conn.subscribeMessage(
        (next) => {
          if (gen !== state.gen) return;
          // null: Who was unloaded. The subscription stays and reports when it is back.
          if (next) setSnap(next);
          else setStatus("not_loaded");
        },
        { type: `${WS}/subscribe` },
        { resubscribe: false },
      );
      state.unsub = unsub;
      await unsub;
    } catch (err) {
      if (gen !== state.gen) return;
      const e = S.whoError(err);
      if (!e.isWho) console.warn("Cloudless Who: connection failed", err);
      setStatus(e.code === "not_loaded" ? "not_loaded" : "error");
      // Who may still be starting; try again a little later.
      state.retry = setTimeout(() => {
        if (gen === state.gen) start();
      }, state.retryDelay);
      state.retryDelay = Math.min(state.retryDelay * 2, 60000);
    }
  }

  sharedReady.then(async () => {
    const hass = await S.waitForHass();
    attach(hass.connection);
    // HA may replace its connection object, for example after a new login.
    setInterval(() => {
      const conn = S.getHass()?.connection;
      if (conn && conn !== state.conn) attach(conn);
    }, 3000);
  });

  // ---- activity --------------------------------------------------------------------------------

  const onActivity = () => {
    const now = Date.now();
    if (!state.snap?.device || now - state.lastActivity < ACTIVITY_MS) return;
    state.lastActivity = now;
    call({ type: `${WS}/activity` }).catch(() => {
      state.lastActivity = 0;
    });
  };
  window.addEventListener("pointerdown", onActivity, { capture: true, passive: true });
  window.addEventListener("keydown", onActivity, { capture: true, passive: true });

  // ---- switching and PIN ---------------------------------------------------------------------

  async function askPin(person, subtitle, submit, lockedUntil) {
    await sharedReady;
    const hass = S.getHass();
    const result = await S.pinPad({ hass, person, subtitle, lockedUntil, submit });
    return result !== false;
  }

  async function switchTo(pid) {
    await sharedReady;
    const hass = S.getHass();
    const snap = state.snap;
    if (!snap) return false;
    if (snap.active?.id === pid) return true;
    const person = (snap.persons || []).find((p) => p.id === pid);
    if (!person) {
      S.toast(S.tr(hass).errors.not_selectable, true);
      return false;
    }
    const send = (pin) => call({ type: `${WS}/switch`, person: pid, ...(pin ? { pin } : {}) });
    const subtitle = S.tr(hass).pinSwitch;
    if (person.pin_on_switch) return askPin(person, subtitle, send, person.locked_until);
    try {
      await send();
      return true;
    } catch (err) {
      const e = S.whoError(err);
      if (e.code === "pin_required" || e.code === "locked") return askPin(person, subtitle, send, e.data.until);
      S.toast(S.errorText(hass, e), true);
      return false;
    }
  }

  async function unlock() {
    await sharedReady;
    const hass = S.getHass();
    await ready;
    const snap = state.snap;
    const active = snap?.active;
    if (!active) {
      S.toast(S.tr(hass).errors.unauthorized, true);
      return false;
    }
    if (!active.has_pin) {
      S.toast(S.tr(hass).errors.no_pin, true);
      return false;
    }
    return askPin(active, S.tr(hass).pinUnlock, (pin) => call({ type: `${WS}/unlock`, pin }), snap.locked_until || active.locked_until);
  }

  async function setPin() {
    await sharedReady;
    await ready;
    const hass = S.getHass();
    const t = S.tr(hass);
    const active = state.snap?.active;
    if (!active) {
      S.toast(t.errors.unauthorized, true);
      return false;
    }
    const pad = (subtitle, submit, lockedUntil) => S.pinPad({ hass, person: active, subtitle, submit, lockedUntil });
    let old = null;
    if (active.has_pin) {
      old = await pad(t.pinOld, (pin) => call({ type: `${WS}/check_pin`, pin }).then(() => pin), active.locked_until);
      if (!old) return false;
    }
    const next = await pad(t.pinNew, async (pin) => pin);
    if (!next) return false;
    const done = await pad(t.pinRepeat, async (pin) => {
      if (pin !== next) throw { code: `${WS}_pin_mismatch` };
      // Someone may have switched the person at this device in the meantime.
      if (state.snap?.active?.id !== active.id) throw { code: `${WS}_unauthorized` };
      await call({ type: `${WS}/set_pin`, new: next, ...(old ? { old } : {}) });
    });
    if (!done) return false;
    S.toast(t.pinDone);
    return true;
  }

  async function setPicture() {
    await sharedReady;
    await ready;
    const hass = S.getHass();
    const active = state.snap?.active;
    if (!active) {
      S.toast(S.tr(hass).errors.unauthorized, true);
      return false;
    }
    return S.pickPicture({
      hass,
      name: active.name,
      current: active.picture,
      removable: active.own_picture,
      submit: (picture) => {
        // Someone may have switched the person at this device in the meantime.
        if (state.snap?.active?.id !== active.id) throw { code: `${WS}_unauthorized` };
        return call({ type: `${WS}/set_picture`, picture });
      },
    });
  }

  /** What the active person may change about themselves. */
  function ownActions(active) {
    const t = S.tr(S.getHass());
    return [
      { key: "setpin", icon: "key", label: active.has_pin ? t.pinChange : t.pinSet },
      { key: "picture", icon: "image", label: t.picChange },
    ];
  }

  async function own(anchor) {
    await sharedReady;
    const active = state.snap?.active;
    if (!active) return false;
    const picked = await S.pickPerson({ hass: S.getHass(), persons: [], anchor, title: active.name, actions: ownActions(active) });
    if (picked?.action === "setpin") return setPin();
    if (picked?.action === "picture") return setPicture();
    return false;
  }

  async function choose(anchor) {
    await sharedReady;
    const hass = S.getHass();
    const snap = state.snap;
    if (!snap?.device) return false;
    const t = S.tr(hass);
    const actions = [];
    const active = snap.active;
    if (active?.has_pin) {
      actions.push(active.unlocked ? { key: "lock", icon: "lock", label: t.lock } : { key: "unlock", icon: "unlock", label: t.unlock });
    }
    if (active) actions.push(...ownActions(active));
    if (snap.is_admin && snap.can_manage !== "deny") actions.push({ key: "settings", icon: "gear", label: t.settings });
    const picked = await S.pickPerson({
      hass,
      persons: snap.persons,
      activeId: active?.id ?? null,
      anchor,
      title: snap.device.name,
      actions,
    });
    if (!picked) return false;
    if (picked.action === "unlock") return unlock();
    if (picked.action === "lock") return api.lock();
    if (picked.action === "setpin") return setPin();
    if (picked.action === "picture") return setPicture();
    if (picked.action === "settings") {
      api.openSettings();
      return true;
    }
    return switchTo(picked.person);
  }

  // ---- overlay ---------------------------------------------------------------------------------

  let host = null;
  let root = null;

  const CSS = `
:host { all: initial; }
.wrap { position: fixed; z-index: 4; right: calc(12px + env(safe-area-inset-right)); }
.wrap.top_right { top: calc(var(--header-height, 56px) + env(safe-area-inset-top) + 10px); }
.wrap.bottom_right { bottom: calc(16px + env(safe-area-inset-bottom)); right: calc(16px + env(safe-area-inset-right)); }
button { position: relative; display: block; padding: 0; border: 0; border-radius: 50%; cursor: pointer; background: transparent;
  box-shadow: 0 2px 10px rgba(0,0,0,.22), 0 0 0 2px var(--card-background-color, #fff); transition: transform .12s, box-shadow .12s;
  -webkit-tap-highlight-color: transparent; font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif); }
button:hover { transform: scale(1.05); }
button:active { transform: scale(.96); }
button:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--card-background-color, #fff), 0 0 0 4px var(--primary-color, #03a9f4); }
.badge { position: absolute; right: -3px; bottom: -3px; width: 18px; height: 18px; border-radius: 50%; display: flex; align-items: center;
  justify-content: center; background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff);
  box-shadow: 0 0 0 2px var(--card-background-color, #fff); }
`;

  function hidden() {
    const snap = state.snap;
    if (!snap?.device || !(snap.persons || []).length) return true;
    if ((snap.device.overlay || "top_right") === "off") return true;
    const q = new URLSearchParams(window.location.search);
    if (q.get("who") === "off") return true;
    const path = window.location.pathname;
    if (path === "/config" || path.startsWith("/config/")) return true;
    if (path === S.PANEL_PATH || path.startsWith(`${S.PANEL_PATH}/`) || path === "/cloudless" || path.startsWith("/cloudless/")) return true;
    // Only on dashboards, when HA tells us which panel this is.
    const panels = S.getHass()?.panels;
    const seg = path.split("/")[1] || "";
    if (panels && panels[seg]) return !DASHBOARDS.includes(panels[seg].component_name);
    return false;
  }

  function render() {
    if (!S) return;
    if (hidden()) {
      if (host) host.style.display = "none";
      return;
    }
    const snap = state.snap;
    const hass = S.getHass();
    if (!host) {
      host = document.createElement("div");
      host.id = "cloudless-who-overlay";
      root = host.attachShadow({ mode: "open" });
      S.hideBrokenImages(root);
      root.addEventListener("click", (ev) => {
        const b = ev.target.closest("button");
        if (b) choose(b);
      });
      document.body.appendChild(host);
    }
    host.style.display = "";
    const active = snap.active;
    const pos = snap.device.overlay === "bottom_right" ? "bottom_right" : "top_right";
    const size = pos === "bottom_right" ? 52 : 42;
    const t = S.tr(hass);
    const label = `${active?.name || t.nobody} · ${t.choose}`;
    const key = JSON.stringify([pos, active?.id, active?.name, active?.picture, active?.unlocked, S.lang(hass)]);
    if (host.dataset.key === key) return;
    host.dataset.key = key;
    root.innerHTML = `<style>${S.AVATAR_CSS}${CSS}</style>
      <div class="wrap ${pos}"><button aria-label="${S.esc(label)}" title="${S.esc(label)}">${S.avatar(active, size)}${
        active?.unlocked ? `<span class="badge">${S.svg("unlock", 11, 2.6)}</span>` : ""
      }</button></div>`;
  }

  const rerender = () => {
    if (host) host.dataset.key = "";
    render();
  };
  window.addEventListener("location-changed", () => setTimeout(rerender, 0));
  window.addEventListener("popstate", () => setTimeout(rerender, 0));
}
