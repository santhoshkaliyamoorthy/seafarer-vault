import * as Crypto from 'expo-crypto';

/** UUID v4. Uses the platform Web Crypto when present (Node in tests), otherwise expo-crypto. */
export function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return c?.randomUUID ? c.randomUUID() : Crypto.randomUUID();
}
