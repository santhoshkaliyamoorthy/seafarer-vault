/**
 * Device wiring for the vault: encrypted attachments, pickers, preview and sharing.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { expoCipher, expoHasher } from '@/src/security/expoCipher';

import { attachmentService, type AttachmentRow } from './attachmentService';
import { expoBlobStore, plaintextCacheFile } from './expoBlobStore';

export function vaultService(db: SQLiteDatabase) {
  return attachmentService({ db, cipher: expoCipher, hasher: expoHasher, store: expoBlobStore });
}

export interface PickedFile {
  bytes: Uint8Array;
  mime: string;
  name: string;
}

export type PickResult = { ok: true; file: PickedFile } | { ok: false; reason: 'cancelled' | 'permission' };

async function readUri(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}

export async function pickFromCamera(): Promise<PickResult> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: 'permission' };
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85, exif: false });
  if (r.canceled || !r.assets[0]) return { ok: false, reason: 'cancelled' };
  const a = r.assets[0];
  return { ok: true, file: { bytes: await readUri(a.uri), mime: a.mimeType ?? 'image/jpeg', name: a.fileName ?? 'photo.jpg' } };
}

export async function pickFromLibrary(): Promise<PickResult> {
  // The system photo picker needs no library permission on iOS 14+ and Android 13+.
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, exif: false });
  if (r.canceled || !r.assets[0]) return { ok: false, reason: 'cancelled' };
  const a = r.assets[0];
  return { ok: true, file: { bytes: await readUri(a.uri), mime: a.mimeType ?? 'image/jpeg', name: a.fileName ?? 'image.jpg' } };
}

export async function pickPdf(): Promise<PickResult> {
  const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  if (r.canceled || !r.assets[0]) return { ok: false, reason: 'cancelled' };
  const a = r.assets[0];
  const bytes = await readUri(a.uri);
  try {
    new File(a.uri).delete(); // remove the picker's unencrypted cache copy
  } catch {
    // ignore: the cache is also wiped at launch
  }
  return { ok: true, file: { bytes, mime: 'application/pdf', name: a.name } };
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 without relying on btoa or Buffer. */
export function toBase64(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  if (i < bytes.length) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + '=';
  }
  return out;
}

/** Images are previewed from memory as a data URI, so no plaintext file is written. */
export async function imageDataUri(svc: ReturnType<typeof vaultService>, row: AttachmentRow): Promise<string> {
  return `data:${row.mime};base64,${toBase64(await svc.read(row))}`;
}

/**
 * Shares one attachment through the OS share sheet. The caller must have asked
 * the user to confirm first. The plaintext copy is deleted afterwards.
 */
export async function shareAttachment(svc: ReturnType<typeof vaultService>, row: AttachmentRow, displayName: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const ext = row.mime === 'application/pdf' ? 'pdf' : row.mime === 'image/png' ? 'png' : 'jpg';
  const safe = displayName.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 60) || 'document';
  const f = plaintextCacheFile(`${safe}.${ext}`);
  f.create({ overwrite: true });
  await f.write(await svc.read(row));
  try {
    await Sharing.shareAsync(f.uri, { mimeType: row.mime, dialogTitle: `Share ${safe}` });
  } finally {
    if (f.exists) f.delete();
  }
}
