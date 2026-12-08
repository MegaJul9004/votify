"use client";

const TOKEN_STORAGE_KEY = "votify_voter_token";
const TOKEN_COOKIE_NAME = "votify_vt";
const VOTED_STORAGE_KEY = "votify_voted_polls";
const IDB_NAME = "votify_idb";
const IDB_STORE = "kv";
const IDB_TOKEN_KEY = "voter_token";
const IDB_VOTED_KEY = "voted_polls";

function generateUuidFallback(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function readCookie(name: string): string | null {
  try {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function writeCookie(name: string, value: string): void {
  try {
    const maxAge = 60 * 60 * 24 * 365;
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax${secure}`;
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

function readLocalStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in private mode
  }
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function getOrCreateVoterToken(): Promise<string> {
  const lsToken = readLocalStorage(TOKEN_STORAGE_KEY);
  const cookieToken = readCookie(TOKEN_COOKIE_NAME);
  const idbToken = await idbGet<string>(IDB_TOKEN_KEY);

  const existing = lsToken || cookieToken || idbToken;
  const token = existing && existing.trim().length >= 8 ? existing.trim() : generateUuidFallback();

  if (lsToken !== token) writeLocalStorage(TOKEN_STORAGE_KEY, token);
  if (cookieToken !== token) writeCookie(TOKEN_COOKIE_NAME, token);
  if (idbToken !== token) await idbSet(IDB_TOKEN_KEY, token);

  return token;
}

function getCanvasSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 220;
    canvas.height = 40;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "no-2d";

    ctx.textBaseline = "top";
    ctx.font = "14px 'Arial', sans-serif";
    const grad = ctx.createLinearGradient(0, 0, 220, 0);
    grad.addColorStop(0, "#8b5cf6");
    grad.addColorStop(1, "#d946ef");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 220, 40);

    ctx.fillStyle = "#ffffff";
    ctx.fillText("Votify-FP-v1 🗳️", 8, 10);
    ctx.strokeStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(190, 20, 10, 0, Math.PI * 1.5);
    ctx.stroke();

    return canvas.toDataURL();
  } catch {
    return "canvas-err";
  }
}

function getWebGLSignature(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl") ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) return "no-webgl";

    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (!dbg) {
      return `${gl.getParameter(gl.VENDOR)}|${gl.getParameter(gl.RENDERER)}`;
    }
    const vendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL);
    const renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
    return `${String(vendor)}|${String(renderer)}`;
  } catch {
    return "webgl-err";
  }
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(buf), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  }

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 255);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

export async function collectBrowserFingerprint(): Promise<string> {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    userAgentData?: {
      brands?: { brand: string; version: string }[];
      mobile?: boolean;
      platform?: string;
    };
  };

  let timeZone = "";
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    timeZone = "";
  }

  const payload = {
    sw: window.screen?.width ?? 0,
    sh: window.screen?.height ?? 0,
    cd: window.screen?.colorDepth ?? 0,
    dpr: window.devicePixelRatio ?? 1,
    tz: timeZone,
    tzo: new Date().getTimezoneOffset(),
    langs: Array.isArray(nav.languages) ? nav.languages : [nav.language ?? ""],
    hc: nav.hardwareConcurrency ?? 0,
    dm: nav.deviceMemory ?? 0,
    mtp: nav.maxTouchPoints ?? 0,
    plat: nav.platform ?? "",
    ua: nav.userAgent ?? "",
    uad: nav.userAgentData
      ? {
          brands: nav.userAgentData.brands ?? [],
          mobile: Boolean(nav.userAgentData.mobile),
          platform: nav.userAgentData.platform ?? "",
        }
      : null,
    canvas: getCanvasSignature(),
    webgl: getWebGLSignature(),
  };

  return sha256Hex(JSON.stringify(payload));
}

function parseVotedMap(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export async function getLocalVotedOption(
  pollId: string,
): Promise<string | null> {
  const lsMap = parseVotedMap(readLocalStorage(VOTED_STORAGE_KEY));
  if (lsMap[pollId]) return lsMap[pollId];

  const idbMap = await idbGet<Record<string, string>>(IDB_VOTED_KEY);
  if (idbMap && typeof idbMap === "object" && idbMap[pollId]) {
    return idbMap[pollId];
  }
  return null;
}

export async function saveLocalVotedOption(
  pollId: string,
  optionId: string,
): Promise<void> {
  const lsMap = parseVotedMap(readLocalStorage(VOTED_STORAGE_KEY));
  const idbMap = (await idbGet<Record<string, string>>(IDB_VOTED_KEY)) ?? {};

  const merged: Record<string, string> = {
    ...idbMap,
    ...lsMap,
    [pollId]: optionId,
  };

  writeLocalStorage(VOTED_STORAGE_KEY, JSON.stringify(merged));
  await idbSet(IDB_VOTED_KEY, merged);
}
