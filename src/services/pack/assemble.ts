/**
 * Collects the user's chosen documents, in their order, into pack items:
 * decrypts each attachment and prepares images (resize/compress, HEIC to JPEG)
 * through a port so this runs in tests without native modules.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import type { SeafarerDocumentRow } from '@/src/data/types';
import type { PackItem, PackPage, SizeTarget } from '@/src/domain/pack/joiningPack';

import type { AttachmentService } from '../attachmentService';

export interface ImagePrep {
  /** Returns JPEG or PNG bytes suitable for the PDF, resized for the target. */
  prepare(bytes: Uint8Array, mime: string, target: SizeTarget): Promise<{ kind: 'jpeg' | 'png'; bytes: Uint8Array }>;
}

export async function assemblePackItems(
  db: SQLiteDatabase,
  att: AttachmentService,
  documentIds: string[],
  prep: ImagePrep,
  target: SizeTarget,
): Promise<PackItem[]> {
  const items: PackItem[] = [];
  for (const id of documentIds) {
    const d = await db.getFirstAsync<SeafarerDocumentRow>('SELECT * FROM seafarer_documents WHERE id = ?', id);
    if (!d) continue;
    const pages: PackPage[] = [];
    // Front, back, then numbered pages, then PDFs.
    const order = { FRONT: 0, BACK: 1, PAGE: 2, PDF: 3 } as Record<string, number>;
    const rows = (await att.list(id)).sort((a, b) => order[a.kind] - order[b.kind] || a.page_index - b.page_index);
    for (const r of rows) {
      const bytes = await att.read(r);
      if (r.mime === 'application/pdf') pages.push({ kind: 'pdf', bytes });
      else pages.push(await prep.prepare(bytes, r.mime, target));
    }
    const validUntil = d.validity_kind === 'LIFETIME' ? 'Lifetime' : d.validity_kind === 'EXPIRES' ? d.expiry_date : null;
    items.push({ title: d.name, number: d.number, expiry: validUntil, pages });
  }
  return items;
}
