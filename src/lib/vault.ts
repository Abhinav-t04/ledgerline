/**
 * Encrypted vault for data at rest in the browser.
 * Passphrase → PBKDF2-SHA256 (600k iterations, random 16-byte salt) → AES-256-GCM key (non-extractable).
 * Every save uses a fresh 96-bit IV. A short known-plaintext "check" lets us tell a wrong passphrase
 * from a damaged vault. The passphrase and key never touch storage.
 */
export const VAULT_ITERATIONS = 600_000;
export const MIN_PASSPHRASE = 10;
const VERSION = 1;

export interface VaultBlob {
  v: 1;
  kdf: { name: "PBKDF2-SHA256"; iterations: number; salt: string };
  check: { iv: string; ct: string };
  data: { iv: string; ct: string };
  updatedAt: string;
}

export class VaultError extends Error {
  constructor(message: string, readonly code: "wrong_passphrase" | "damaged" | "weak") {
    super(message);
  }
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const CHECK = "ledgerline-vault-check-v1";

async function derive(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase.normalize("NFKC")) as BufferSource, "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false, // non-extractable: scripts can use it but can't read it out
    ["encrypt", "decrypt"],
  );
}

async function seal(key: CryptoKey, text: string, aad: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource, additionalData: enc.encode(aad) as BufferSource }, key, enc.encode(text) as BufferSource));
  return { iv: b64(iv), ct: b64(ct) };
}

async function open(key: CryptoKey, box: { iv: string; ct: string }, aad: string) {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) as BufferSource, additionalData: enc.encode(aad) as BufferSource }, key, unb64(box.ct) as BufferSource);
  return dec.decode(pt);
}

/** Rough strength estimate for feedback only (bits ≈ length × log2(alphabet)). */
export function passphraseStrength(p: string): { bits: number; label: "too short" | "weak" | "fair" | "strong" } {
  if (p.length < MIN_PASSPHRASE) return { bits: 0, label: "too short" };
  let pool = 0;
  if (/[a-z]/.test(p)) pool += 26;
  if (/[A-Z]/.test(p)) pool += 26;
  if (/\d/.test(p)) pool += 10;
  if (/ /.test(p)) pool += 1; // spaces between words add little on their own
  if (/[^a-zA-Z0-9 ]/.test(p)) pool += 33;
  const unique = new Set(p).size;
  const bits = Math.round(Math.min(p.length, unique * 2) * Math.log2(Math.max(pool, 2)));
  return { bits, label: bits < 50 ? "weak" : bits < 75 ? "fair" : "strong" };
}

export interface Unlocked {
  key: CryptoKey;
  salt: Uint8Array;
  iterations: number;
}

/** Create a new vault key (first-time setup or passphrase change). */
export async function createKey(passphrase: string, iterations = VAULT_ITERATIONS): Promise<Unlocked> {
  if (passphrase.length < MIN_PASSPHRASE) throw new VaultError(`Use at least ${MIN_PASSPHRASE} characters.`, "weak");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { key: await derive(passphrase, salt, iterations), salt, iterations };
}

export async function lock(u: Unlocked, plaintext: string): Promise<VaultBlob> {
  const aad = `ledgerline:vault:v${VERSION}`;
  return {
    v: 1,
    kdf: { name: "PBKDF2-SHA256", iterations: u.iterations, salt: b64(u.salt) },
    check: await seal(u.key, CHECK, `${aad}:check`),
    data: await seal(u.key, plaintext, `${aad}:data`),
    updatedAt: new Date().toISOString(),
  };
}

export async function unlock(blob: VaultBlob, passphrase: string): Promise<{ unlocked: Unlocked; plaintext: string }> {
  const aad = `ledgerline:vault:v${VERSION}`;
  const salt = unb64(blob.kdf.salt);
  const key = await derive(passphrase, salt, blob.kdf.iterations);
  try {
    if ((await open(key, blob.check, `${aad}:check`)) !== CHECK) throw new Error();
  } catch {
    throw new VaultError("That passphrase doesn't open this vault.", "wrong_passphrase");
  }
  try {
    return { unlocked: { key, salt, iterations: blob.kdf.iterations }, plaintext: await open(key, blob.data, `${aad}:data`) };
  } catch {
    throw new VaultError("The passphrase is right but the saved data is damaged.", "damaged");
  }
}

export function isVaultBlob(x: unknown): x is VaultBlob {
  const b = x as VaultBlob;
  return !!b && b.v === 1 && typeof b.kdf?.salt === "string" && typeof b.data?.ct === "string" && typeof b.check?.ct === "string";
}

/** Delay before the next unlock attempt after `failures` wrong tries: 0, 0, 0, 2s, 4s, 8s … capped at 60s */
export const backoffMs = (failures: number) => (failures < 3 ? 0 : Math.min(60_000, 1000 * 2 ** (failures - 2)));
