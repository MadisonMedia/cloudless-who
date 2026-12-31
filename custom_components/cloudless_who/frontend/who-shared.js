// Shared by the Who overlay, card and page: connection, device ID, avatars, person list, PIN pad and texts.

export const DOMAIN = "cloudless_who";
export const PANEL_PATH = "/cloudless-who";
const CLIENT_KEY = "cloudless_who_client";
const CLIENT_RE = /^[A-Za-z0-9_.:-]{4,80}$/;
const Z = 10000;

// ---- small helpers ------------------------------------------------------------------------------

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const fmt = (text, vars = {}) => String(text).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ""));

export const clone = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

export function getHass() {
  return document.querySelector("home-assistant")?.hass || null;
}

export function lang(hass) {
  const h = hass || getHass();
  const l = (h && (h.locale?.language || h.language)) || "en";
  return String(l).toLowerCase().startsWith("de") ? "de" : "en";
}

/** Locale for Intl formatting, as close to the HA setting as possible. */
export function locale(hass) {
  const h = hass || getHass();
  return h?.locale?.language || h?.language || (lang(h) === "de" ? "de-DE" : "en-GB");
}

/** Resolves with the hass object as soon as it has a connection. */
export function waitForHass() {
  return new Promise((resolve) => {
    let delay = 200;
    const tick = () => {
      const hass = getHass();
      if (hass?.connection) resolve(hass);
      else {
        setTimeout(tick, delay);
        delay = Math.min(delay * 1.5, 2000);
      }
    };
    tick();
  });
}

export function randomHex(length) {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, length);
}

export const newPersonId = () => `p_${randomHex(8)}`;

/** The browser's own ID: Fully Kiosk's device ID, else one kept in localStorage. */
export function clientId() {
  try {
    if (window.fully && typeof window.fully.getDeviceId === "function") {
      const id = String(window.fully.getDeviceId() || "").replace(/[^A-Za-z0-9_.:-]/g, "").slice(0, 80);
      if (CLIENT_RE.test(id)) return id;
    }
  } catch (_err) {
    // not in Fully Kiosk after all
  }
  let id = null;
  try {
    id = localStorage.getItem(CLIENT_KEY);
  } catch (_err) {
    id = null;
  }
  if (!id || !CLIENT_RE.test(id)) {
    id = `c_${randomHex(12)}`;
    try {
      localStorage.setItem(CLIENT_KEY, id);
    } catch (_err) {
      // private mode: a new ID per visit
    }
  }
  return id;
}

/** A name for a new device from the user agent, e.g. "Chrome on Android". */
export function deviceName(l = "en", ua = navigator.userAgent) {
  let browser = "Browser";
  if (/Fully ?Kiosk/i.test(ua)) browser = "Fully Kiosk";
  else if (/Home ?Assistant\//i.test(ua)) browser = "Home Assistant App";
  else if (/Edg(e|A|iOS)?\//.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/.test(ua)) browser = "Opera";
  else if (/SamsungBrowser/.test(ua)) browser = "Samsung Internet";
  else if (/Firefox\/|FxiOS/.test(ua)) browser = "Firefox";
  else if (/Chrome\/|CriOS|Chromium/.test(ua)) browser = "Chrome";
  else if (/Safari\//.test(ua)) browser = "Safari";
  let os = "";
  if (/Android/.test(ua)) os = "Android";
  else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) os = "iPad";
  else if (/iPhone|iPod/.test(ua)) os = "iPhone";
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Windows/.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
  else if (/Linux/.test(ua)) os = "Linux";
  return os ? `${browser} ${l === "de" ? "auf" : "on"} ${os}` : browser;
}

export function navigate(path) {
  if (window.location.pathname === path) return;
  window.history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}

// ---- time ---------------------------------------------------------------------------------------

const formatters = new Map();
function formatter(loc, opts) {
  const key = `${loc}|${JSON.stringify(opts)}`;
  if (!formatters.has(key)) {
    try {
      formatters.set(key, new Intl.DateTimeFormat(loc, opts));
    } catch (_err) {
      formatters.set(key, new Intl.DateTimeFormat("en-GB", opts));
    }
  }
  return formatters.get(key);
}

export const fmtTime = (hass, iso) => (iso ? formatter(locale(hass), { hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "");

export function fmtDateTime(hass, iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date();
  const same = d.toDateString() === today.toDateString();
  const time = fmtTime(hass, iso);
  if (same) return time;
  const opts = { day: "numeric", month: "short" };
  if (d.getFullYear() !== today.getFullYear()) opts.year = "numeric";
  return `${formatter(locale(hass), opts).format(d)}, ${time}`;
}

/** "vor 5 Minuten" / "5 minutes ago". */
export function fmtAgo(hass, iso) {
  if (!iso) return "";
  const sec = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return T[lang(hass)].justNow;
  let rtf;
  try {
    rtf = new Intl.RelativeTimeFormat(locale(hass), { numeric: "auto" });
  } catch (_err) {
    rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  }
  const min = Math.round(sec / 60);
  if (min < 60) return rtf.format(-min, "minute");
  const h = Math.round(min / 60);
  if (h < 24) return rtf.format(-h, "hour");
  const d = Math.round(h / 24);
  if (d < 60) return rtf.format(-d, "day");
  return rtf.format(-Math.round(d / 30), "month");
}

/** Seconds as 0:42 or 1:02:05. */
export function fmtCountdown(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

export const secondsUntil = (iso) => (iso ? (new Date(iso).getTime() - Date.now()) / 1000 : 0);

// ---- texts --------------------------------------------------------------------------------------

export const T = {
  de: {
    choose: "Person wählen",
    nobody: "Niemand",
    unknownPerson: "Unbekannte Person",
    pinSwitch: "PIN für den Wechsel",
    pinUnlock: "PIN zum Freischalten",
    pinEnter: "PIN eingeben",
    wrongPin: "Falsche PIN. Bitte noch einmal.",
    lockedFor: "Gesperrt · noch {time}",
    lockedHint: "Zu viele falsche PINs.",
    ok: "OK",
    cancel: "Abbrechen",
    close: "Schließen",
    backspace: "Ziffer löschen",
    digits: "{n} Ziffern eingegeben",
    unlock: "Mit PIN freischalten",
    pinSet: "PIN setzen",
    pinChange: "PIN ändern",
    pinOld: "Bisherige PIN",
    pinNew: "Neue PIN, 4 bis 8 Ziffern",
    pinRepeat: "Neue PIN wiederholen",
    pinDone: "PIN gespeichert",
    own: "PIN und Bild",
    picChange: "Bild ändern",
    picTitle: "Bild wählen",
    picUpload: "Eigenes Bild hochladen",
    picRemove: "Bild entfernen",
    picBusy: "Bild wird hochgeladen …",
    picGroups: { people: "Menschen", kids: "Kinder", voxel: "Klötzchen", animals: "Tiere", figures: "Figuren", plain: "Schlicht", initials: "Mit Kürzel" },
    picFonts: { "": "Klar", round: "Rund", serif: "Serifen", script: "Schreibschrift", mono: "Schreibmaschine", narrow: "Schmal" },
    picLetters: "Buchstaben",
    picFont: "Schriftart",
    lock: "Freigabe beenden",
    unlockedUntil: "Freigeschaltet bis {time}",
    unlockedSwitch: "Freigeschaltet bis zum Wechsel",
    unlockedAction: "Freigeschaltet für eine Aktion",
    pinOnSwitch: "PIN beim Wechsel",
    settings: "Who-Einstellungen",
    justNow: "gerade eben",
    errors: {
      pin_required: "Dafür ist die PIN nötig.",
      wrong_pin: "Falsche PIN.",
      pin_mismatch: "Die PINs sind nicht gleich. Bitte noch einmal.",
      locked: "Zu viele falsche PINs. Versuche es später noch einmal.",
      not_selectable: "Diese Person ist an diesem Gerät nicht wählbar.",
      no_device: "Diese Verbindung gehört zu keinem Gerät.",
      unauthorized: "Die aktive Person darf das nicht.",
      invalid: "Ungültige Eingabe.",
      not_loaded: "Cloudless Who ist nicht eingerichtet.",
      bad_image: "Dieses Bild lässt sich nicht lesen.",
      upload: "Das Hochladen hat nicht geklappt.",
      no_pin: "Für diese Person ist keine PIN gesetzt.",
      unknown_person: "Unbekannte Person.",
      unknown_room: "Dieser Bereich ist kein Raum von Who.",
      unknown_device: "Unbekanntes Gerät.",
      duplicate_person: "Eine Person ist doppelt vorhanden.",
      user_twice: "Ein HA-Benutzer ist mehreren Personen zugeordnet.",
      no_admin: "Mindestens eine Person muss Who-Admin sein.",
      outdated: "Die Einstellungen wurden inzwischen an anderer Stelle geändert. Lade die Seite neu.",
      admin_only: "Nur für Administratoren.",
      connection: "Keine Verbindung zu Home Assistant.",
      unknown: "Das hat nicht geklappt: {msg}",
    },
  },
  en: {
    choose: "Choose person",
    nobody: "Nobody",
    unknownPerson: "Unknown person",
    pinSwitch: "PIN to switch",
    pinUnlock: "PIN to unlock",
    pinEnter: "Enter PIN",
    wrongPin: "Wrong PIN. Please try again.",
    lockedFor: "Locked · {time} left",
    lockedHint: "Too many wrong PINs.",
    ok: "OK",
    cancel: "Cancel",
    close: "Close",
    backspace: "Delete digit",
    digits: "{n} digits entered",
    unlock: "Unlock with PIN",
    pinSet: "Set PIN",
    pinChange: "Change PIN",
    pinOld: "Current PIN",
    pinNew: "New PIN, 4 to 8 digits",
    pinRepeat: "Repeat the new PIN",
    pinDone: "PIN saved",
    own: "PIN and picture",
    picChange: "Change picture",
    picTitle: "Choose a picture",
    picUpload: "Upload your own picture",
    picRemove: "Remove picture",
    picBusy: "Uploading the picture …",
    picGroups: { people: "People", kids: "Kids", voxel: "Blocks", animals: "Animals", figures: "Figures", plain: "Plain", initials: "With initials" },
    picFonts: { "": "Clear", round: "Round", serif: "Serif", script: "Script", mono: "Typewriter", narrow: "Narrow" },
    picLetters: "Letters",
    picFont: "Font",
    lock: "End unlock",
    unlockedUntil: "Unlocked until {time}",
    unlockedSwitch: "Unlocked until the next switch",
    unlockedAction: "Unlocked for one action",
    pinOnSwitch: "PIN to switch",
    settings: "Who settings",
    justNow: "just now",
    errors: {
      pin_required: "This needs the PIN.",
      wrong_pin: "Wrong PIN.",
      pin_mismatch: "The PINs do not match. Please try again.",
      locked: "Too many wrong PINs. Try again later.",
      not_selectable: "This person cannot be chosen on this device.",
      no_device: "This connection belongs to no device.",
      unauthorized: "The active person may not do this.",
      invalid: "Invalid input.",
      not_loaded: "Cloudless Who is not set up.",
      bad_image: "This picture cannot be read.",
      upload: "The upload did not work.",
      no_pin: "This person has no PIN.",
      unknown_person: "Unknown person.",
      unknown_room: "This area is not a Who room.",
      unknown_device: "Unknown device.",
      duplicate_person: "A person exists twice.",
      user_twice: "An HA user belongs to more than one person.",
      no_admin: "At least one person must be a Who admin.",
      outdated: "The settings were changed elsewhere in the meantime. Reload the page.",
      admin_only: "Administrators only.",
      connection: "No connection to Home Assistant.",
      unknown: "That did not work: {msg}",
    },
  },
};

export const tr = (hass) => T[lang(hass)];

/** Turn a websocket error into {code, data}. Who sends `cloudless_who_<code>` with JSON details. */
export function whoError(err) {
  const raw = err && typeof err === "object" ? err : { message: String(err ?? "") };
  const full = String(raw.code || raw.error?.code || "");
  const isWho = full.startsWith(`${DOMAIN}_`);
  const code = isWho ? full.slice(DOMAIN.length + 1) : full || "unknown";
  const message = typeof raw.message === "string" ? raw.message : "";
  let data = {};
  if (message.startsWith("{")) {
    try {
      data = JSON.parse(message) || {};
    } catch (_err) {
      data = {};
    }
  } else if (isWho && message && message !== code && /^[a-z_]+$/.test(message)) {
    data = { detail: message };
  }
  return { code, data, message, isWho };
}

/** A readable text for an error, in the language of HA. */
export function errorText(hass, err) {
  const e = err && "isWho" in err ? err : whoError(err);
  const t = tr(hass).errors;
  if (e.data?.detail && t[e.data.detail]) return t[e.data.detail];
  if (t[e.code]) return t[e.code];
  if (String(e.code) === "3" || e.code === "connection_lost") return t.connection;
  return fmt(t.unknown, { msg: e.message || e.code });
}

/** Status line of an unlock, or "" if not unlocked. */
export function unlockText(hass, active) {
  if (!active?.unlocked) return "";
  const t = tr(hass);
  if (active.unlock_mode === "action") return t.unlockedAction;
  if (active.unlocked_until) return fmt(t.unlockedUntil, { time: fmtTime(hass, active.unlocked_until) });
  return t.unlockedSwitch;
}

// ---- icons --------------------------------------------------------------------------------------

export const ICONS = {
  check: "M20 6L9 17l-5-5",
  close: "M18 6L6 18 M6 6l12 12",
  lock: "M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-7A1.5 1.5 0 0 1 6.5 11z M8 11V7.5a4 4 0 0 1 8 0V11",
  unlock: "M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-7A1.5 1.5 0 0 1 6.5 11z M8 11V7.5a4 4 0 0 1 7.7-1.5",
  deny: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M5.6 5.6l12.8 12.8",
  gear: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  backspace: "M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z M17 9l-6 6 M11 9l6 6",
  chevDown: "M6 9l6 6 6-6",
  chevR: "M9 18l6-6-6-6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0",
  userOff: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0 M3 3l18 18",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M1.5 21a7.5 7.5 0 0 1 15 0 M16 3.1a4 4 0 0 1 0 7.8 M19 14.3a7.5 7.5 0 0 1 3.5 6.7",
  shield: "M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5z",
  tablet: "M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M11 18h2",
  room: "M3 10.5L12 3l9 7.5 M5 9v11h14V9 M10 20v-6h4v6",
  list: "M8 6h13 M8 12h13 M8 18h13 M3.5 6h.01 M3.5 12h.01 M3.5 18h.01",
  sliders: "M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6",
  image: "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M8.5 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 20",
  upload: "M12 16V4 M7 9l5-5 5 5 M5 20h14",
  plus: "M12 5v14 M5 12h14",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  trash: "M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6 M10 11v6 M14 11v6",
  alert: "M12 9v4 M12 17h.01 M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  download: "M12 3v12 M7 10l5 5 5-5 M5 21h14",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  swap: "M7 4L3 8l4 4 M3 8h13 M17 20l4-4-4-4 M21 16H8",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2",
  key: "M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M12 11v10 M12 15h3 M12 18h2",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 11v5 M12 8h.01",
  refresh: "M21 12a9 9 0 1 1-2.6-6.4 M21 3v6h-6",
  return: "M9 14L4 9l5-5 M4 9h11a5 5 0 0 1 0 10h-3",
};

export function svg(name, size = 18, width = 1.9) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${ICONS[name] || ""}"></path></svg>`;
}

// ---- avatars ------------------------------------------------------------------------------------

export function initials(name) {
  const parts = String(name || "").trim().split(/[\s\-_]+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).replace(/^./, (c) => c.toUpperCase());
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** A calm hue from the person's ID, so the same person keeps the same colour everywhere. */
export function hueOf(key) {
  let h = 0;
  for (const ch of String(key || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [205, 265, 330, 15, 35, 150, 180, 240, 290, 95][h % 10];
}

/** Round picture, or initials on a coloured circle. `person` null shows "nobody". */
export function avatar(person, size = 40, cls = "") {
  const style = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px`;
  if (!person) {
    return `<span class="who-av none ${cls}" style="${style}" aria-hidden="true">${svg("userOff", Math.round(size * 0.5), 1.8)}</span>`;
  }
  const pic = person.picture;
  return `<span class="who-av ${cls}" style="${style};--who-hue:${hueOf(person.id || person.name)}" aria-hidden="true"><span class="who-av-i">${esc(initials(person.name))}</span>${
    pic ? `<img src="${esc(pic)}" alt="" draggable="false">` : ""
  }</span>`;
}

export const AVATAR_CSS = `
.who-av { position: relative; display: inline-flex; align-items: center; justify-content: center; flex: none; border-radius: var(--who-avatar-radius, 50%); overflow: hidden;
  background: hsl(var(--who-hue, 210) 42% 52%); color: #fff; font-weight: 500; letter-spacing: .02em; user-select: none; line-height: 1; }
.who-av img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.who-av.none { background: color-mix(in srgb, var(--primary-text-color, #212121) 8%, transparent); color: var(--secondary-text-color, #727272); }
`;

/** Pictures that fail to load make way for the initials behind them. */
export function hideBrokenImages(root) {
  root.addEventListener(
    "error",
    (ev) => {
      if (ev.target?.tagName === "IMG" && ev.target.parentElement?.classList.contains("who-av")) ev.target.remove();
    },
    true,
  );
}

// ---- floating layers (list, PIN pad, toast) -------------------------------------------------------

const LAYER_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.layer { font-family: var(--ha-font-family-body, Roboto, "Segoe UI", system-ui, sans-serif); color: var(--primary-text-color, #212121);
  -webkit-font-smoothing: antialiased; font-size: 14px; }
${AVATAR_CSS}
`;

function layerHost(name) {
  const host = document.createElement("div");
  host.setAttribute("data-cloudless-who", name);
  host.style.cssText = `position:fixed;inset:0;z-index:${Z};`;
  const root = host.attachShadow({ mode: "open" });
  hideBrokenImages(root);
  document.body.appendChild(host);
  return { host, root };
}

const surface = "var(--ha-dialog-surface-background, var(--mdc-theme-surface, var(--card-background-color, #fff)))";

// -- person list --

const LIST_CSS = `
.back { position: fixed; inset: 0; background: transparent; }
.pop { position: fixed; min-width: 248px; max-width: min(340px, calc(100vw - 16px)); max-height: min(70vh, 560px); overflow-y: auto;
  background: ${surface}; border-radius: 18px; padding: 6px;
  box-shadow: 0 10px 34px rgba(0,0,0,.24), 0 0 0 1px color-mix(in srgb, var(--divider-color, rgba(0,0,0,.12)) 70%, transparent);
  animation: pop .14s ease-out; transform-origin: var(--origin, top right); }
@keyframes pop { from { opacity: 0; transform: scale(.96); } to { opacity: 1; transform: none; } }
.sheet .back { background: rgba(0,0,0,.38); animation: fade .15s ease-out; }
.sheet .pop { left: 0 !important; right: 0 !important; top: auto !important; bottom: 0 !important; max-width: none; width: 100%;
  border-radius: 22px 22px 0 0; padding: 8px 8px calc(12px + env(safe-area-inset-bottom)); animation: rise .18s ease-out; }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes rise { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
.title { padding: 10px 12px 6px; font-size: 12px; font-weight: 500; letter-spacing: .04em; text-transform: uppercase; color: var(--secondary-text-color, #727272); }
.item { width: 100%; display: flex; align-items: center; gap: 12px; padding: 7px 10px; min-height: 52px; border: 0; border-radius: 12px;
  background: transparent; text-align: left; font-size: 15px; }
.item:hover, .item:focus-visible { background: color-mix(in srgb, var(--primary-text-color, #212121) 6%, transparent); outline: none; }
.item.sel { background: color-mix(in srgb, var(--primary-color, #03a9f4) 12%, transparent); }
.item .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item .sub { display: block; font-size: 12px; color: var(--secondary-text-color, #727272); }
.item .mark { color: var(--primary-color, #03a9f4); display: flex; }
.item .pin { color: var(--secondary-text-color, #727272); display: flex; }
.sep { height: 1px; margin: 6px 8px; background: var(--divider-color, rgba(0,0,0,.12)); }
.act { min-height: 44px; font-size: 14px; color: var(--primary-text-color); }
.act .ic { width: 36px; display: flex; justify-content: center; color: var(--secondary-text-color, #727272); }
`;

let openList = null;

/**
 * Show a list of persons. Resolves with {person: id|null} for a choice (null = nobody, only with `nobody`),
 * {action: key} for an extra action, or null when closed.
 */
export function pickPerson({ hass, persons, activeId, anchor, title, nobody = false, actions = [] }) {
  if (openList) openList(null);
  const t = tr(hass);
  const { host, root } = layerHost("list");
  const narrow = window.innerWidth < 520;
  const items = [];
  if (nobody) items.push({ id: null, html: avatar(null, 36), name: t.nobody });
  for (const p of persons || []) items.push({ id: p.id, html: avatar(p, 36), name: p.name, pin: p.pin_on_switch });
  const list = items
    .map((it, i) => {
      const sel = it.id === (activeId ?? null) && (it.id !== null || nobody);
      return `<button class="item ${sel ? "sel" : ""}" data-i="${i}" role="menuitemradio" aria-checked="${sel}">
        ${it.html}<span class="nm">${esc(it.name)}</span>
        ${it.pin ? `<span class="pin" title="${esc(t.pinOnSwitch)}">${svg("lock", 16)}</span>` : ""}
        ${sel ? `<span class="mark">${svg("check", 18, 2.4)}</span>` : ""}</button>`;
    })
    .join("");
  const acts = actions
    .map((a, i) => `<button class="item act" data-a="${i}" role="menuitem"><span class="ic">${svg(a.icon, 18)}</span><span class="nm">${esc(a.label)}</span></button>`)
    .join("");
  root.innerHTML = `<style>${LAYER_CSS}${LIST_CSS}</style>
    <div class="layer ${narrow ? "sheet" : ""}"><div class="back"></div>
      <div class="pop" role="menu" aria-label="${esc(title || t.choose)}">
        <div class="title">${esc(title || t.choose)}</div>${list}${acts ? `${list ? `<div class="sep"></div>` : ""}${acts}` : ""}
      </div></div>`;
  const pop = root.querySelector(".pop");
  if (!narrow) {
    const r = anchor?.getBoundingClientRect?.();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    let left;
    let top;
    if (r) {
      left = r.right - w;
      if (left < 8) left = Math.min(r.left, window.innerWidth - w - 8);
      top = r.bottom + 8;
      if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
      pop.style.setProperty("--origin", `${r.left + r.width / 2 - left}px ${top > r.top ? "0" : "100%"}`);
    } else {
      left = (window.innerWidth - w) / 2;
      top = Math.max(8, (window.innerHeight - h) / 2);
    }
    pop.style.left = `${Math.max(8, left)}px`;
    pop.style.top = `${top}px`;
  }
  const prevFocus = document.activeElement;
  return new Promise((resolve) => {
    const close = (value) => {
      if (openList !== close) return;
      openList = null;
      window.removeEventListener("keydown", onKey, true);
      host.remove();
      try {
        prevFocus?.focus?.();
      } catch (_err) {
        // element is gone
      }
      resolve(value);
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        ev.preventDefault();
        close(null);
      } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        const btns = [...root.querySelectorAll("button")];
        const i = btns.indexOf(root.activeElement);
        const next = btns[(i + (ev.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length];
        next?.focus();
        ev.preventDefault();
      }
    };
    openList = close;
    window.addEventListener("keydown", onKey, true);
    root.querySelector(".back").addEventListener("click", () => close(null));
    root.querySelector(".pop").addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.a !== undefined) close({ action: actions[Number(b.dataset.a)].key });
      else close({ person: items[Number(b.dataset.i)].id });
    });
    (root.querySelector(".item.sel") || root.querySelector(".item"))?.focus({ preventScroll: true });
  });
}

// -- PIN pad --

const PIN_CSS = `
.back { position: fixed; inset: 0; background: rgba(8,10,14,.52); display: flex; align-items: center; justify-content: center; padding: 12px;
  animation: fade .15s ease-out; }
@keyframes fade { from { opacity: 0; } to { opacity: 1; } }
.dlg { position: relative; width: min(372px, 100%); max-height: calc(100vh - 24px); overflow-y: auto; background: ${surface};
  border-radius: 28px; padding: 26px 24px 16px; box-shadow: 0 24px 70px rgba(0,0,0,.4); display: flex; flex-direction: column; align-items: center;
  animation: up .18s ease-out; outline: none; }
@keyframes up { from { transform: translateY(10px) scale(.98); opacity: 0; } to { transform: none; opacity: 1; } }
.x { position: absolute; top: 10px; right: 10px; width: 40px; height: 40px; border-radius: 50%; border: 0; background: transparent;
  display: flex; align-items: center; justify-content: center; color: var(--secondary-text-color, #727272); }
.x:hover { background: color-mix(in srgb, var(--primary-text-color) 7%, transparent); }
.name { margin-top: 12px; font-size: 20px; font-weight: 500; text-align: center; }
.sub { margin-top: 2px; font-size: 13px; color: var(--secondary-text-color, #727272); text-align: center; }
.dots { display: flex; gap: 12px; margin: 20px 0 6px; height: 16px; align-items: center; }
.dot { width: 13px; height: 13px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--primary-text-color, #212121) 35%, transparent);
  transition: background .1s, border-color .1s, transform .1s; }
.dot.on { background: var(--primary-text-color, #212121); border-color: var(--primary-text-color, #212121); transform: scale(1.05); }
.dots.busy .dot.on { animation: pulse .8s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: .35; } }
.dots.shake { animation: shake .38s ease-in-out; }
@keyframes shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
.msg { min-height: 22px; margin: 4px 0 10px; font-size: 14px; text-align: center; color: var(--secondary-text-color, #727272); }
.msg.err { color: var(--error-color, #db4437); }
.msg.lock { color: var(--error-color, #db4437); font-weight: 500; font-variant-numeric: tabular-nums; }
.pad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; width: 100%; max-width: 300px; }
.key { height: clamp(56px, 9.5vh, 76px); border: 0; border-radius: 999px; font-size: 28px; font-weight: 400; font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--primary-text-color, #212121) 7%, transparent); display: flex; align-items: center; justify-content: center;
  transition: background .1s, transform .06s; touch-action: manipulation; user-select: none; }
.key:hover { background: color-mix(in srgb, var(--primary-text-color, #212121) 11%, transparent); }
.key:active { transform: scale(.95); background: color-mix(in srgb, var(--primary-text-color, #212121) 16%, transparent); }
.key.fn { background: transparent; color: var(--secondary-text-color, #727272); }
.key.ok { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
.key:disabled { opacity: .35; cursor: default; transform: none; }
.key.ok:disabled { background: color-mix(in srgb, var(--primary-text-color, #212121) 10%, transparent); color: var(--secondary-text-color); opacity: .6; }
.cancel { margin-top: 12px; height: 40px; padding: 0 18px; border: 0; border-radius: 20px; background: transparent; font-size: 14px; font-weight: 500;
  color: var(--primary-color, #03a9f4); }
.cancel:hover { background: color-mix(in srgb, var(--primary-color, #03a9f4) 10%, transparent); }
`;

let openPad = null;
const IDLE_MS = 60000;

/**
 * Ask for a PIN. `submit(pin)` sends it and throws a websocket error when it is wrong.
 * Resolves with submit's result (or true), or false when closed without success.
 */
export function pinPad({ hass, person, subtitle, lockedUntil = null, submit }) {
  if (openPad) openPad(false);
  const t = tr(hass);
  const { host, root } = layerHost("pin");
  root.innerHTML = `<style>${LAYER_CSS}${PIN_CSS}</style>
    <div class="layer"><div class="back">
      <div class="dlg" role="dialog" aria-modal="true" aria-label="${esc(t.pinEnter)}" tabindex="-1">
        <button class="x" data-k="close" aria-label="${esc(t.close)}">${svg("close", 20)}</button>
        ${avatar(person, 76)}
        <div class="name">${esc(person?.name || t.unknownPerson)}</div>
        <div class="sub">${esc(subtitle || t.pinEnter)}</div>
        <div class="dots" aria-live="polite"></div>
        <div class="msg" role="status"></div>
        <div class="pad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="key" data-k="${n}">${n}</button>`).join("")}
          <button class="key fn" data-k="back" aria-label="${esc(t.backspace)}">${svg("backspace", 26, 1.7)}</button>
          <button class="key" data-k="0">0</button>
          <button class="key ok" data-k="ok" aria-label="${esc(t.ok)}">${svg("check", 28, 2.4)}</button>
        </div>
        <button class="cancel" data-k="close">${esc(t.cancel)}</button>
      </div></div></div>`;
  const dlg = root.querySelector(".dlg");
  const dotsEl = root.querySelector(".dots");
  const msgEl = root.querySelector(".msg");
  const keys = [...root.querySelectorAll(".key")];
  let pin = "";
  let busy = false;
  let until = lockedUntil && secondsUntil(lockedUntil) > 0 ? lockedUntil : null;
  let message = "";
  let messageKind = "";
  let idle = null;
  let ticker = null;
  const prevFocus = document.activeElement;

  const draw = () => {
    const slots = Math.max(4, Math.min(8, pin.length + (pin.length >= 4 && pin.length < 8 ? 1 : 0)));
    dotsEl.innerHTML = Array.from({ length: slots }, (_, i) => `<span class="dot ${i < pin.length ? "on" : ""}"></span>`).join("");
    dotsEl.setAttribute("aria-label", fmt(t.digits, { n: pin.length }));
    dotsEl.classList.toggle("busy", busy);
    const locked = until && secondsUntil(until) > 0;
    if (locked) {
      msgEl.className = "msg lock";
      msgEl.textContent = fmt(t.lockedFor, { time: fmtCountdown(secondsUntil(until)) });
    } else {
      msgEl.className = `msg ${messageKind}`;
      msgEl.textContent = message;
    }
    for (const k of keys) {
      const key = k.dataset.k;
      if (key === "ok") k.disabled = busy || locked || pin.length < 4;
      else if (key === "back") k.disabled = busy || !pin.length;
      else k.disabled = busy || locked || pin.length >= 8;
    }
  };

  const startTicker = () => {
    clearInterval(ticker);
    ticker = setInterval(() => {
      if (until && secondsUntil(until) <= 0) {
        until = null;
        message = "";
        messageKind = "";
        clearInterval(ticker);
      }
      draw();
    }, 250);
  };

  return new Promise((resolve) => {
    const close = (value) => {
      if (openPad !== close) return;
      openPad = null;
      clearTimeout(idle);
      clearInterval(ticker);
      window.removeEventListener("keydown", onKey, true);
      host.remove();
      try {
        prevFocus?.focus?.();
      } catch (_err) {
        // element is gone
      }
      resolve(value);
    };
    const touch = () => {
      clearTimeout(idle);
      idle = setTimeout(() => close(false), IDLE_MS);
    };
    const send = async () => {
      if (busy || pin.length < 4 || (until && secondsUntil(until) > 0)) return;
      busy = true;
      message = "";
      draw();
      try {
        const result = await submit(pin);
        busy = false;
        close(result === undefined || result === null ? true : result);
      } catch (err) {
        busy = false;
        pin = "";
        const e = whoError(err);
        if (e.code === "locked") {
          until = e.data.until || new Date(Date.now() + 30000).toISOString();
          message = t.lockedHint;
          messageKind = "err";
          startTicker();
        } else if (e.code === "wrong_pin") {
          message = t.wrongPin;
          messageKind = "err";
        } else {
          message = errorText(hass, e);
          messageKind = "err";
        }
        dotsEl.classList.remove("shake");
        void dotsEl.offsetWidth;
        dotsEl.classList.add("shake");
        draw();
        touch();
      }
    };
    const press = (key) => {
      touch();
      if (key === "close") return close(false);
      if (key === "ok") return send();
      if (busy) return undefined;
      if (key === "back") pin = pin.slice(0, -1);
      else if (/^\d$/.test(key) && pin.length < 8 && !(until && secondsUntil(until) > 0)) {
        pin += key;
        if (messageKind === "err") {
          message = "";
          messageKind = "";
        }
      }
      draw();
      return undefined;
    };
    const onKey = (ev) => {
      let key = null;
      if (/^\d$/.test(ev.key)) key = ev.key;
      else if (ev.key === "Backspace") key = "back";
      else if (ev.key === "Enter") key = "ok";
      else if (ev.key === "Escape") key = "close";
      if (key === null) return;
      ev.preventDefault();
      ev.stopPropagation();
      press(key);
    };
    openPad = close;
    window.addEventListener("keydown", onKey, true);
    root.querySelector(".back").addEventListener("click", (ev) => {
      if (ev.target.classList.contains("back")) close(false);
    });
    dlg.addEventListener("click", (ev) => {
      const b = ev.target.closest("button[data-k]");
      if (b && !b.disabled) press(b.dataset.k);
    });
    if (until) startTicker();
    draw();
    touch();
    dlg.focus({ preventScroll: true });
  });
}

// -- pictures --

const AVATARS = [
  { key: "people", styles: [["jonna", 60]] },
  { key: "kids", styles: [["jonna-kids", 40]] },
  { key: "voxel", styles: [["voxel-art", 40]] },
  { key: "animals", styles: [["bears", 24], ["dogs", 24]] },
  { key: "figures", styles: [["critters", 8], ["sprouts", 8], ["voxel-bot", 8], ["pixelbot", 8]] },
  { key: "plain", styles: [["gaze-3d", 8], ["shape-face", 8], ["line-face", 8]] },
  { key: "initials", styles: [["glass", 20], ["waves", 20]] },
];
const AVATAR_URL = "/cloudless_who_static/avatars/";
// The backend draws the initials into these; see avatars.py.
const INITIALS_URL = "/api/cloudless_who/avatar/";
const PICTURE_SIZE = 512;

/** Cut a picture to a square, scale it down and store it in Home Assistant. Returns its address. */
async function uploadPicture(hass, file, name) {
  let blob;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PICTURE_SIZE;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
    bitmap.close();
    blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  } catch (_err) {
    blob = null;
  }
  if (!blob) throw { code: `${DOMAIN}_bad_image` };
  const body = new FormData();
  // The backend deletes only uploads whose name starts like this.
  const label = String(name || "").replace(/[^\p{L}\p{N} _-]/gu, "").trim();
  body.append("file", blob, `cloudless-who${label ? ` ${label}` : ""}.jpg`);
  let id = null;
  try {
    const resp = await hass.fetchWithAuth("/api/image/upload", { method: "POST", body });
    if (resp.ok) id = (await resp.json()).id;
  } catch (_err) {
    id = null;
  }
  if (!id) throw { code: `${DOMAIN}_upload` };
  return `/api/image/serve/${id}/${PICTURE_SIZE}x${PICTURE_SIZE}`;
}

const PICTURE_CSS = `
.dlg.pics { width: min(560px, 100%); align-items: stretch; padding: 22px 20px 20px; }
.pics h2 { margin: 0 48px 14px 4px; font-size: 20px; font-weight: 500; }
.tools { display: flex; flex-wrap: wrap; gap: 8px; }
.tool { display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 16px; border: 0; border-radius: 21px; font-size: 14px; font-weight: 500;
  background: color-mix(in srgb, var(--primary-text-color, #212121) 7%, transparent); }
.tool:hover { background: color-mix(in srgb, var(--primary-text-color, #212121) 12%, transparent); }
.pics .msg { margin: 6px 4px 0; min-height: 20px; text-align: left; }
.pics h3 { margin: 10px 4px 8px; font-size: 12px; font-weight: 500; letter-spacing: .04em; text-transform: uppercase; color: var(--secondary-text-color, #727272); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(60px, 1fr)); gap: 8px; }
.pic { padding: 0; border: 0; border-radius: 14px; overflow: hidden; aspect-ratio: 1; background: color-mix(in srgb, var(--primary-text-color, #212121) 6%, transparent); }
.pic img { display: block; width: 100%; height: 100%; }
.pic:hover, .pic:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
.pic.sel { outline: 3px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
.opts { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 10px; }
.opts:empty { display: none; }
.nav { position: sticky; top: -22px; z-index: 1; margin: 4px -20px 0; padding: 8px 20px; background: ${surface}; }
.opt { min-height: 34px; padding: 0 13px; border: 0; border-radius: 17px; font-size: 13px; background: color-mix(in srgb, var(--primary-text-color, #212121) 7%, transparent); }
.opt:hover { background: color-mix(in srgb, var(--primary-text-color, #212121) 12%, transparent); }
.opt.sel { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, #fff); }
.pics .x { z-index: 2; }
.busy .grid, .busy .tools { opacity: .5; pointer-events: none; }
`;

let openPics = null;

/**
 * Choose an avatar or upload a picture. `submit(address)` stores the choice, null removes the own picture.
 * Resolves with true when something was chosen, else false.
 */
export function pickPicture({ hass, name = "", current = null, removable = false, submit }) {
  if (openPics) openPics(false);
  const t = tr(hass);
  const { host, root } = layerHost("picture");
  const letters = [...initials(name)].filter((c) => /[\p{L}\p{N}]/u.test(c)).slice(0, 2).join("");
  // Initials: one or two letters and the font, as in the picture chosen before.
  const chosen = current?.startsWith(INITIALS_URL) ? current.slice(INITIALS_URL.length, -4).split("/") : [];
  let font = chosen.length === 3 && t.picFonts[chosen[1]] ? chosen[1] : "";
  let one = false;
  try {
    one = chosen.length > 1 && [...decodeURIComponent(chosen[chosen.length - 1])].length === 1;
  } catch {
    // Not a valid address: start with two letters.
  }
  const address = (g, avatarName) => {
    if (g.key !== "initials" || !letters) return `${AVATAR_URL}${avatarName}.svg`;
    const text = one ? [...letters][0] : letters;
    return `${INITIALS_URL}${avatarName}/${font ? `${font}/` : ""}${encodeURIComponent(text)}.svg`;
  };
  const pics = (g) =>
    g.styles
      .flatMap(([style, count]) => Array.from({ length: count }, (_, i) => `${style}-${i + 1}`))
      .map((avatarName) => {
        const url = address(g, avatarName);
        return `<button class="pic ${url === current ? "sel" : ""}" data-p="${esc(url)}" aria-label="${avatarName}"><img src="${esc(url)}" alt="" loading="lazy" draggable="false"></button>`;
      })
      .join("");
  const choice = (key, value, label, on) => `<button class="opt ${on ? "sel" : ""}" data-${key}="${esc(value)}" aria-pressed="${on}">${esc(label)}</button>`;
  const options = () =>
    letters
      ? `<div class="opts" role="group" aria-label="${esc(t.picLetters)}">${
          [...letters].length > 1 ? choice("n", "2", letters, !one) + choice("n", "1", [...letters][0], one) : ""
        }</div><div class="opts" role="group" aria-label="${esc(t.picFont)}">${Object.entries(t.picFonts)
          .map(([key, label]) => choice("font", key, label, key === font))
          .join("")}</div>`
      : "";
  const nav = AVATARS.map((g) => `<button class="opt" data-go="${g.key}">${esc(t.picGroups[g.key])}</button>`).join("");
  const groups = AVATARS.map(
    (g) => `<h3 data-g="${g.key}">${esc(t.picGroups[g.key])}</h3>${g.key === "initials" ? `<div class="own">${options()}</div>` : ""}<div class="grid" data-grid="${g.key}">${pics(g)}</div>`,
  ).join("");
  root.innerHTML = `<style>${LAYER_CSS}${PIN_CSS}${PICTURE_CSS}</style>
    <div class="layer"><div class="back">
      <div class="dlg pics" role="dialog" aria-modal="true" aria-label="${esc(t.picTitle)}" tabindex="-1">
        <button class="x" data-k="close" aria-label="${esc(t.close)}">${svg("close", 20)}</button>
        <h2>${esc(t.picTitle)}</h2>
        <div class="tools"><button class="tool" data-k="upload">${svg("upload", 17)}${esc(t.picUpload)}</button>${
          removable ? `<button class="tool" data-k="remove">${svg("trash", 17)}${esc(t.picRemove)}</button>` : ""
        }</div>
        <input type="file" accept="image/*" hidden>
        <div class="msg" role="status"></div><div class="opts nav">${nav}</div>${groups}
      </div></div></div>`;
  const dlg = root.querySelector(".dlg");
  const msgEl = root.querySelector(".msg");
  const input = root.querySelector("input");
  const prevFocus = document.activeElement;
  return new Promise((resolve) => {
    const close = (value) => {
      if (openPics !== close) return;
      openPics = null;
      window.removeEventListener("keydown", onKey, true);
      host.remove();
      try {
        prevFocus?.focus?.();
      } catch (_err) {
        // element is gone
      }
      resolve(value);
    };
    const onKey = (ev) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      close(false);
    };
    const run = async (get, text = "") => {
      if (dlg.classList.contains("busy")) return;
      dlg.classList.add("busy");
      msgEl.className = "msg";
      msgEl.textContent = text;
      try {
        await submit(await get());
        close(true);
      } catch (err) {
        dlg.classList.remove("busy");
        msgEl.className = "msg err";
        msgEl.textContent = errorText(hass, err);
        dlg.scrollTop = 0;
      }
    };
    openPics = close;
    window.addEventListener("keydown", onKey, true);
    root.querySelector(".back").addEventListener("click", (ev) => {
      if (ev.target.classList.contains("back")) close(false);
    });
    dlg.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.k === "close") close(false);
      else if (b.dataset.k === "upload") input.click();
      else if (b.dataset.k === "remove") run(async () => null);
      else if (b.dataset.p) run(async () => b.dataset.p);
      else if (b.dataset.go) {
        const nav = root.querySelector(".nav");
        dlg.scrollTo({ top: root.querySelector(`[data-g="${b.dataset.go}"]`).offsetTop - nav.offsetHeight - 4, behavior: "smooth" });
      } else if (b.dataset.n || b.dataset.font !== undefined) {
        if (b.dataset.n) one = b.dataset.n === "1";
        else font = b.dataset.font;
        root.querySelector(".own").innerHTML = options();
        root.querySelector('[data-grid="initials"]').innerHTML = pics(AVATARS.find((g) => g.key === "initials"));
      }
    });
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.value = "";
      if (file) run(() => uploadPicture(hass, file, name), t.picBusy);
    });
    dlg.focus({ preventScroll: true });
  });
}

/** Whether a PIN pad is open right now. */
export const pinPadOpen = () => !!openPad;

// -- toast --

let toastHost = null;
export function toast(text, error = false) {
  if (toastHost) toastHost.remove();
  const host = document.createElement("div");
  host.setAttribute("data-cloudless-who", "toast");
  host.style.cssText = `position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:${Z + 1};pointer-events:none;`;
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${LAYER_CSS}
    .t { display: flex; gap: 10px; align-items: center; max-width: min(460px, calc(100vw - 32px)); padding: 12px 18px; border-radius: 14px;
      background: #323232; color: #f1f1f1; box-shadow: 0 10px 30px rgba(0,0,0,.3);
      animation: rise .18s ease-out; line-height: 1.4; }
    .t svg { flex: none; color: ${error ? "#ff8a80" : "currentColor"}; }
    @keyframes rise { from { transform: translateY(10px); opacity: 0; } to { transform: none; opacity: 1; } }</style>
    <div class="layer"><div class="t" role="status">${svg(error ? "alert" : "check", 18, 2.1)}<span>${esc(text)}</span></div></div>`;
  document.body.appendChild(host);
  toastHost = host;
  setTimeout(() => {
    host.remove();
    if (toastHost === host) toastHost = null;
  }, 3400);
}
