/**
 * SQLCipher database encryption (expo-sqlite built with useSQLCipher).
 *
 * The 256-bit raw key is random, stored in the Keychain/Keystore
 * (WHEN_UNLOCKED_THIS_DEVICE_ONLY), and passed as a raw hex key so SQLCipher
 * skips its own passphrase KDF. `PRAGMA cipher_version` proves SQLCipher is
 * linked; plain SQLite ignores PRAGMA key, so we never assume encryption.
 */
import { getRandomBytes } from 'expo-crypto';
import { File } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import { defaultDatabaseDirectory, deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

import { keyPragma, type DbEncryption, type KeyableDb } from './dbKey';

const DB_KEY = 'sv.db_key.v1';
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

let status: DbEncryption = { status: 'UNKNOWN' };
export const dbEncryptionStatus = () => status;

export async function getOrCreateDbKeyHex(): Promise<string> {
  const saved = await SecureStore.getItemAsync(DB_KEY, OPTS);
  if (saved && /^[0-9a-f]{64}$/.test(saved)) return saved;
  const hex = Array.from(getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(DB_KEY, hex, OPTS);
  return hex;
}

/** Must be the first statement on the connection. */
export async function applyDbKey(db: KeyableDb, hex: string): Promise<DbEncryption> {
  await db.execAsync(keyPragma(hex));
  const r = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  status = r?.cipher_version ? { status: 'ENCRYPTED', cipherVersion: r.cipher_version } : { status: 'UNAVAILABLE' };
  return status;
}

/**
 * Converts a database written by an earlier, unencrypted build into an
 * encrypted one with sqlcipher_export, before the app opens it with the key.
 */
export async function encryptExistingDatabase(name: string, hex: string): Promise<'NONE' | 'MIGRATED' | 'UNAVAILABLE'> {
  const dir: string = defaultDatabaseDirectory;
  const file = new File(dir.startsWith('file:') ? dir : `file://${dir}`, name);
  if (!file.exists || file.size === 0) return 'NONE';
  const db = await openDatabaseAsync(name);
  try {
    const v = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (!v?.cipher_version) return 'UNAVAILABLE';
    try {
      await db.getFirstAsync('SELECT count(*) AS n FROM sqlite_master'); // readable without a key = plaintext
    } catch {
      return 'NONE'; // already encrypted
    }
    const tmp = `${name}.enc`;
    await db.execAsync(`ATTACH DATABASE '${dir.replace(/^file:\/\//, '')}/${tmp}' AS enc KEY "x'${hex}'"; SELECT sqlcipher_export('enc'); DETACH DATABASE enc;`);
    await db.closeAsync();
    await deleteDatabaseAsync(name);
    new File(file.parentDirectory, tmp).move(file);
    return 'MIGRATED';
  } finally {
    try {
      await db.closeAsync();
    } catch {
      // already closed
    }
  }
}
