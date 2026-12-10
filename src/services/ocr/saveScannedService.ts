/**
 * Saves a sea-service contract the user has reviewed after a scan, and keeps
 * the scanned pages as encrypted evidence (brief §8: retain the original).
 *
 * Pages go on the CDC the user linked; if none is linked, they go on a new
 * "Sea-service scan" document in the Other category, with no expiry (we never
 * invent an expiry date). Each page is linked to the contract through
 * sea_service_evidence.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { newId } from '@/src/data/ids';
import { addDocument } from '@/src/data/repositories/documentsRepo';
import { addSeaService, deleteSeaService, type SeaServiceInput, type VesselInput } from '@/src/data/repositories/seaServiceRepo';

import type { AttachmentService } from '../attachmentService';

export interface PageBytes {
  bytes: Uint8Array;
  mime: string;
}

export interface SavedScan {
  serviceId: string;
  evidenceDocumentId: string;
  attachmentIds: string[];
}

/** Pages already stored in the vault, by document name, so the user can be warned before saving twice. */
export async function pagesAlreadyStored(att: AttachmentService, pages: PageBytes[]): Promise<string[]> {
  const names = new Set<string>();
  for (const p of pages) for (const d of await att.findDuplicates(p.bytes)) names.add(d.name);
  return [...names];
}

export async function saveScannedService(
  db: SQLiteDatabase,
  att: AttachmentService,
  vessel: VesselInput,
  service: SeaServiceInput,
  pages: PageBytes[],
): Promise<SavedScan> {
  // The contract first: a duplicate contract stops here, before any file is written.
  const serviceId = await addSeaService(db, vessel, { ...service, source: 'OCR' });
  const attachmentIds: string[] = [];
  let evidenceDocumentId = service.cdc_document_id;
  let createdDoc = false;
  try {
    if (!evidenceDocumentId) {
      evidenceDocumentId = await addDocument(db, {
        category_code: 'OTHER',
        name: `Sea-service scan: ${vessel.name} ${service.sign_on}`.slice(0, 120),
        validity_kind: 'NO_EXPIRY',
        doc_type_code: null, number: null, issuing_authority: null, issue_date: null, expiry_date: null,
        revalidation_due: null, refresher_due: null, notes: 'Pages scanned as evidence for a sea-service contract.',
      });
      createdDoc = true;
    }
    const start = (await db.getFirstAsync<{ n: number }>(
      `SELECT COALESCE(MAX(page_index) + 1, 0) AS n FROM document_attachments WHERE document_id = ? AND kind = 'PAGE'`,
      evidenceDocumentId,
    ))?.n ?? 0;
    for (let i = 0; i < pages.length; i++) {
      const a = await att.add(evidenceDocumentId, 'PAGE', pages[i].bytes, pages[i].mime, start + i);
      attachmentIds.push(a.id);
      await db.runAsync(
        `INSERT INTO sea_service_evidence (id, sea_service_id, document_id, attachment_id, kind) VALUES (?, ?, ?, ?, 'SCAN_PAGE')`,
        newId(), serviceId, evidenceDocumentId, a.id,
      );
    }
  } catch (e) {
    // Roll back by hand: files are outside the database transaction.
    for (const id of attachmentIds) await att.remove(id);
    if (createdDoc && evidenceDocumentId) await att.deleteDocument(evidenceDocumentId);
    await deleteSeaService(db, serviceId);
    throw e;
  }
  return { serviceId, evidenceDocumentId: evidenceDocumentId!, attachmentIds };
}

export async function listServiceEvidence(db: SQLiteDatabase, serviceId: string) {
  return db.getAllAsync<{ document_id: string | null; attachment_id: string | null; kind: string }>(
    'SELECT document_id, attachment_id, kind FROM sea_service_evidence WHERE sea_service_id = ?',
    serviceId,
  );
}
