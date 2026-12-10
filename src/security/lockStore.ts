/** Device side of the app lock: PIN hash, failure count, biometrics. */
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { getRandomBytes } from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { constantTimeEqual, lockoutMs, PIN_SCRYPT } from './lock';

const PIN = 'sv.pin.v1';
const FAILS = 'sv.pin_fails.v1';
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const hex = (u: Uint8Array) => Array.from(u, (b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (h) => parseInt(h, 16));

export async function hasPin(): Promise<boolean> {
  return !!(await SecureStore.getItemAsync(PIN, OPTS));
}

export async function setPin(pin: string): Promise<void> {
  const salt = getRandomBytes(16);
  const h = await scryptAsync(pin, salt, PIN_SCRYPT);
  await SecureStore.setItemAsync(PIN, `${hex(salt)}:${hex(h)}`, OPTS);
  await SecureStore.deleteItemAsync(FAILS, OPTS);
}

export async function clearPin(): Promise<void> {
  await SecureStore.deleteItemAsync(PIN, OPTS);
  await SecureStore.deleteItemAsync(FAILS, OPTS);
}

type Fails = { n: number; last: number };
async function fails(): Promise<Fails> {
  try {
    return JSON.parse((await SecureStore.getItemAsync(FAILS, OPTS)) ?? '{"n":0,"last":0}');
  } catch {
    return { n: 0, last: 0 };
  }
}

/** Remaining wait in ms before another PIN attempt is allowed. */
export async function waitMs(now = Date.now()): Promise<number> {
  const f = await fails();
  return Math.max(0, f.last + lockoutMs(f.n) - now);
}

export async function checkPin(pin: string): Promise<{ ok: boolean; waitMs: number }> {
  const w = await waitMs();
  if (w > 0) return { ok: false, waitMs: w };
  const saved = await SecureStore.getItemAsync(PIN, OPTS);
  if (!saved) return { ok: false, waitMs: 0 };
  const [salt, h] = saved.split(':');
  const ok = constantTimeEqual(await scryptAsync(pin, unhex(salt), PIN_SCRYPT), unhex(h));
  if (ok) {
    await SecureStore.deleteItemAsync(FAILS, OPTS);
    return { ok: true, waitMs: 0 };
  }
  const f = await fails();
  const next = { n: f.n + 1, last: Date.now() };
  await SecureStore.setItemAsync(FAILS, JSON.stringify(next), OPTS);
  return { ok: false, waitMs: lockoutMs(next.n) };
}

export async function biometricsAvailable(): Promise<boolean> {
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  } catch {
    return false;
  }
}

export async function unlockWithBiometrics(): Promise<boolean> {
  const r = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock SeafarerVault',
    cancelLabel: 'Use PIN',
    disableDeviceFallback: true,
    biometricsSecurityLevel: 'strong',
  });
  return r.success;
}
