/**
 * Device implementation: AES-256-GCM from expo-crypto, with the key held in
 * the iOS Keychain / Android Keystore through expo-secure-store. No custom
 * cryptography (brief §17).
 */
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, CryptoDigestAlgorithm, digest } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import type { Cipher, Hasher } from './ports';

const FILE_KEY = 'sv.file_key.v1';
const STORE_OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

let keyPromise: Promise<AESEncryptionKey> | null = null;

async function loadOrCreateKey(): Promise<AESEncryptionKey> {
  const saved = await SecureStore.getItemAsync(FILE_KEY, STORE_OPTS);
  if (saved) return AESEncryptionKey.import(saved, 'base64');
  const key = await AESEncryptionKey.generate(256);
  await SecureStore.setItemAsync(FILE_KEY, await key.encoded('base64'), STORE_OPTS);
  return key;
}

function fileKey(): Promise<AESEncryptionKey> {
  keyPromise ??= loadOrCreateKey().catch((e) => {
    keyPromise = null;
    throw e;
  });
  return keyPromise;
}

export const expoCipher: Cipher = {
  async encrypt(plaintext) {
    const sealed = await aesEncryptAsync(plaintext, await fileKey());
    return (await sealed.combined('bytes')) as Uint8Array;
  },
  async decrypt(sealed) {
    const out = await aesDecryptAsync(AESSealedData.fromCombined(sealed), await fileKey(), { output: 'bytes' });
    return out as Uint8Array;
  },
};

export const expoHasher: Hasher = {
  async sha256Hex(data) {
    const buf = await digest(CryptoDigestAlgorithm.SHA256, data as unknown as BufferSource);
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  },
};

/** Used by "Delete all data": the key goes, so any leftover file is unreadable. */
export async function destroyFileKey(): Promise<void> {
  keyPromise = null;
  await SecureStore.deleteItemAsync(FILE_KEY, STORE_OPTS);
}
