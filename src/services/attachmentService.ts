/**
 * Encrypted document attachments. Platform-free: the cipher, hasher and blob
 * store are injected, so this runs in Jest with real AES-GCM.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { newId } from '@/src/data/ids';
import type { BlobStore, Cipher, Hasher } from '@/src/security/ports';

export type AttachmentKind = 'FRONT' | 'BACK' | 'PAGE' | 'PDF';

export interface AttachmentRow {
  id: string;
  document_id: string;
  kind: AttachmentKind;
  page_index: number;
  file_path: string;
  mime: string;
  byte_size: number;
  sha256: string;
  encrypted: 0 | 1;
  created_at: string;
}

export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/heic', 'application/pdf'] as const;
/** 25 MB per file keeps memory use safe on low-end phones. */
export const MAX_BYTES = 25 * 1024 * 1024;

export class AttachmentError extends Error {}

export interface Deps {
  db: SQLiteDatabase;
  cipher: Cipher;
  hasher: Hasher;
  store: BlobStore;
}

export function attachmentService({ db, cipher, hasher, store }: Deps) {
  return {
    /** Other documents that already hold a file with the same content. */
    async findDuplicates(plaintext: Uint8Array): Promise<{ document_id: string; name: string }[]> {
      const sha = await hasher.sha256Hex(plaintext);
      return db.getAllAsync(
        `SELECT DISTINCT a.document_id, d.name FROM document_attachments a JOIN seafarer_documents d ON d.id = a.document_id WHERE a.sha256 = ?`,
        sha,
      );
    },

    async add(documentId: string, kind: AttachmentKind, plaintext: Uint8Array, mime: string, pageIndex = 0): Promise<AttachmentRow> {
      if (!(ALLOWED_MIME as readonly string[]).includes(mime)) throw new AttachmentError(`Unsupported file type: ${mime}`);
      if (plaintext.byteLength === 0) throw new AttachmentError('The file is empty.');
      if (plaintext.byteLength > MAX_BYTES) throw new AttachmentError('The file is larger than 25 MB.');

      const id = newId();
      const name = `${id}.bin`;
      const sha = await hasher.sha256Hex(plaintext);
      await store.write(name, await cipher.encrypt(plaintext));
      try {
        // Front/back are single slots: replace an existing one.
        const replaced = kind === 'FRONT' || kind === 'BACK'
          ? await db.getAllAsync<AttachmentRow>('SELECT * FROM document_attachments WHERE document_id = ? AND kind = ?', documentId, kind)
          : [];
        await db.withTransactionAsync(async () => {
          for (const r of replaced) await db.runAsync('DELETE FROM document_attachments WHERE id = ?', r.id);
          await db.runAsync(
            `INSERT INTO document_attachments (id, document_id, kind, page_index, file_path, mime, byte_size, sha256, encrypted)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            id, documentId, kind, pageIndex, name, mime, plaintext.byteLength, sha,
          );
        });
        for (const r of replaced) await store.delete(r.file_path);
      } catch (e) {
        await store.delete(name); // never leave an orphan file behind
        throw e;
      }
      return (await db.getFirstAsync<AttachmentRow>('SELECT * FROM document_attachments WHERE id = ?', id))!;
    },

    list(documentId: string): Promise<AttachmentRow[]> {
      return db.getAllAsync<AttachmentRow>('SELECT * FROM document_attachments WHERE document_id = ? ORDER BY kind, page_index', documentId);
    },

    async read(row: AttachmentRow): Promise<Uint8Array> {
      const data = await store.read(row.file_path);
      return row.encrypted ? cipher.decrypt(data) : data;
    },

    async remove(id: string): Promise<void> {
      const row = await db.getFirstAsync<AttachmentRow>('SELECT * FROM document_attachments WHERE id = ?', id);
      if (!row) return;
      await db.runAsync('DELETE FROM document_attachments WHERE id = ?', id);
      await store.delete(row.file_path);
    },

    /** Permanently deletes a document, its files and its renewal history. */
    async deleteDocument(documentId: string): Promise<void> {
      const rows = await db.getAllAsync<AttachmentRow>('SELECT * FROM document_attachments WHERE document_id = ?', documentId);
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM seafarer_documents WHERE id = ?', documentId);
      });
      for (const r of rows) await store.delete(r.file_path);
    },
  };
}

export type AttachmentService = ReturnType<typeof attachmentService>;
