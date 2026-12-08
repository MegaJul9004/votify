"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";

export interface E2EEKeyPairJwk {
  publicJwk: JsonWebKey;
  privateJwk: JsonWebKey;
}

const IDB_NAME = "votify_idb";
const IDB_STORE = "kv";

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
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

async function idbGetKeyPair(userId: string): Promise<E2EEKeyPairJwk | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(`e2ee_${userId}`);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as E2EEKeyPairJwk | undefined) ?? null);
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

async function idbSetKeyPair(
  userId: string,
  pair: E2EEKeyPairJwk,
): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(pair, `e2ee_${userId}`);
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

export async function ensureE2EEKeys(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<E2EEKeyPairJwk | null> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return null;
  }

  const storageKey = `votify_e2ee_${userId}`;
  let pair: E2EEKeyPairJwk | null = null;

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      pair = JSON.parse(raw) as E2EEKeyPairJwk;
    }
  } catch {
    pair = null;
  }

  if (!pair) {
    pair = await idbGetKeyPair(userId);
    if (pair) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(pair));
      } catch {
        // ignore
      }
    }
  }

  if (!pair) {
    const generated = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveKey"],
    );
    const publicJwk = await crypto.subtle.exportKey("jwk", generated.publicKey);
    const privateJwk = await crypto.subtle.exportKey(
      "jwk",
      generated.privateKey,
    );
    pair = { publicJwk, privateJwk };

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(pair));
    } catch {
      // ignore
    }
    await idbSetKeyPair(userId, pair);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("e2ee_public_key")
    .eq("id", userId)
    .maybeSingle();

  const remotePub = profile?.e2ee_public_key
    ? JSON.stringify(profile.e2ee_public_key)
    : "";
  const localPub = JSON.stringify(pair.publicJwk);

  if (remotePub !== localPub) {
    await supabase
      .from("profiles")
      .update({ e2ee_public_key: pair.publicJwk as unknown as Json })
      .eq("id", userId);
  }

  return pair;
}

async function deriveSharedAesKey(
  myPrivateJwk: JsonWebKey,
  peerPublicJwk: JsonWebKey,
): Promise<CryptoKey> {
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    myPrivateJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveKey"],
  );
  const publicKey = await crypto.subtle.importKey(
    "jwk",
    peerPublicJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );

  return crypto.subtle.deriveKey(
    { name: "ECDH", public: publicKey },
    privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptMessageForPeer(
  myPrivateJwk: JsonWebKey,
  peerPublicJwk: JsonWebKey,
  plaintext: string,
): Promise<{ ciphertext: string; iv: string }> {
  const key = await deriveSharedAesKey(myPrivateJwk, peerPublicJwk);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    encoded,
  );

  return {
    ciphertext: toBase64(new Uint8Array(encrypted)),
    iv: toBase64(iv),
  };
}

export async function decryptMessageFromPeer(
  myPrivateJwk: JsonWebKey,
  peerPublicJwk: JsonWebKey,
  ciphertext: string,
  iv: string,
): Promise<string> {
  try {
    const key = await deriveSharedAesKey(myPrivateJwk, peerPublicJwk);
    const ivBytes = fromBase64(iv);
    const cipherBytes = fromBase64(ciphertext);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: ivBytes as BufferSource },
      key,
      cipherBytes as BufferSource,
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return "🔒 Verschlüsselte Nachricht (Schlüssel auf anderem Gerät erzeugt)";
  }
}
