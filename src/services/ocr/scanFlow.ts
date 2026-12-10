/**
 * Scan → on-device OCR → field extraction → draft for review.
 * Pure orchestration over ports; the screen supplies native adapters.
 */
import { extractCdcFields } from '@/src/domain/ocr/cdcExtractor';
import { toServiceDraft, type ServiceDraft } from '@/src/domain/ocr/toServiceDraft';
import type { SeaServiceInput, VesselInput } from '@/src/data/repositories/seaServiceRepo';

import type { DocumentScanner, TextRecognizer } from './ports';
import type { PageBytes } from './saveScannedService';

export const MAX_SCAN_PAGES = 4;

export interface ScanResult {
  draft: ServiceDraft;
  pages: PageBytes[];
  /** True when no page produced any text at all. */
  noText: boolean;
}

export async function runScan(
  deps: { scanner: DocumentScanner; recognizer: TextRecognizer; readBytes: (uri: string) => Promise<Uint8Array> },
  base: { vessel: VesselInput; service: SeaServiceInput },
): Promise<ScanResult | null> {
  const scanned = await deps.scanner.scan(MAX_SCAN_PAGES);
  if (!scanned || scanned.length === 0) return null;
  const pages: PageBytes[] = [];
  const texts: string[] = [];
  for (const p of scanned.slice(0, MAX_SCAN_PAGES)) {
    pages.push({ bytes: await deps.readBytes(p.uri), mime: p.uri.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg' });
    try {
      texts.push(await deps.recognizer.recognize(p.uri));
    } catch {
      texts.push(''); // an unreadable page still goes in as evidence
    }
  }
  const joined = texts.join('\n');
  const draft = toServiceDraft(extractCdcFields(joined), base);
  if (texts.some((t) => !t.trim())) draft.warnings.unshift('Some pages had no readable text. Fill those details in yourself.');
  return { draft, pages, noText: joined.trim() === '' };
}
