/**
 * App lock rules (pure). PIN hashing uses scrypt from @noble/hashes; the hash
 * and salt are kept in the Keychain/Keystore. Failed attempts back off.
 */
export const PIN_SCRYPT = { N: 1 << 14, r: 8, p: 1, dkLen: 32 } as const;
export const FREE_ATTEMPTS = 5;
export const MAX_LOCKOUT_MS = 60 * 60 * 1000;

export function validPin(pin: string): string | null {
  if (!/^\d{4,8}$/.test(pin)) return 'Use 4 to 8 digits.';
  if (/^(\d)\1+$/.test(pin)) return 'Avoid a PIN of one repeated digit.';
  if ('0123456789012345'.includes(pin) || '9876543210987654'.includes(pin)) return 'Avoid a sequence like 1234.';
  return null;
}

/** Milliseconds to wait after `failures` wrong PINs: none for the first 5, then 30 s doubling, capped at 1 hour. */
export function lockoutMs(failures: number): number {
  if (failures < FREE_ATTEMPTS) return 0;
  return Math.min(MAX_LOCKOUT_MS, 30_000 * 2 ** (failures - FREE_ATTEMPTS));
}

/** Whether the app should lock on returning to the foreground. */
export function shouldLock(enabled: boolean, backgroundedAt: number | null, now: number, autoLockSeconds: number): boolean {
  if (!enabled) return false;
  if (backgroundedAt === null) return false;
  return now - backgroundedAt >= autoLockSeconds * 1000;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
