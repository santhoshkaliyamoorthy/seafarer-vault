import { scryptAsync } from '@noble/hashes/scrypt.js';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync, getRandomBytes } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Cipher } from '@/src/security/ports';
import { expoCipher } from '@/src/security/expoCipher';

import { expoBlobStore, plaintextCacheFile } from '../expoBlobStore';
import type { BackupDeps } from './backup';

function keyCipher(raw: Uint8Array): Cipher {
  const key = AESEncryptionKey.import(raw);
  return {
    async encrypt(p) {
      const sealed = await aesEncryptAsync(p, await key);
      return (await sealed.combined('bytes')) as Uint8Array;
    },
    async decrypt(s) {
      return (await aesDecryptAsync(AESSealedData.fromCombined(s), await key, { output: 'bytes' })) as Uint8Array;
    },
  };
}

export function nativeBackupDeps(db: SQLiteDatabase): BackupDeps {
  return {
    db,
    fileCipher: expoCipher,
    store: expoBlobStore,
    kdf: (p, salt, o) => scryptAsync(p, salt, o),
    cipherFor: keyCipher,
    randomBytes: (n) => getRandomBytes(n),
    now: () => new Date(),
  };
}

/** The backup is already encrypted, so a cache copy is safe to hand to the share sheet; it is still deleted after. */
export async function shareBackupFile(bytes: Uint8Array, date: string): Promise<void> {
  const f = plaintextCacheFile(`SeafarerVault-backup-${date}.svbackup`);
  f.create({ overwrite: true });
  f.write(bytes);
  try {
    await Sharing.shareAsync(f.uri, { mimeType: 'application/octet-stream', dialogTitle: 'Save your encrypted backup' });
  } finally {
    if (f.exists) f.delete();
  }
}

export async function pickBackupFile(): Promise<Uint8Array | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets?.[0]) return null;
  const f = new File(r.assets[0].uri);
  if ((f.size ?? 0) > 2 * 1024 * 1024 * 1024) throw new Error('This file is too large to be a SeafarerVault backup.');
  try {
    return await f.bytes();
  } finally {
    if (f.exists) f.delete();
  }
}
