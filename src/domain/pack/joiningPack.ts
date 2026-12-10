/**
 * Joining-pack PDF builder (pure JS, pdf-lib). Runs on the phone; nothing is
 * uploaded. The caller supplies decrypted, already-compressed page images and
 * PDF attachments in the order the user chose.
 *
 * Layout: cover, index (document, number or "hidden", expiry, first page),
 * then each document's pages on A4. Every page gets a footer and, if set, a
 * diagonal watermark such as "For ABC Shipping joining only".
 */
import { degrees, PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';

export type PackPage = { kind: 'jpeg' | 'png'; bytes: Uint8Array } | { kind: 'pdf'; bytes: Uint8Array };

export interface PackItem {
  title: string;
  number: string | null;
  expiry: string | null;
  pages: PackPage[];
}

export interface PackOptions {
  holderName: string;
  holderRank: string | null;
  /** E.g. "For ABC Shipping joining only". Null for none. */
  watermark: string | null;
  /** Leave certificate numbers out of the cover and index. Images are not altered. */
  hideNumbers: boolean;
  generatedOn: string;
}

export interface PackResult {
  bytes: Uint8Array;
  pageCount: number;
  index: { title: string; firstPage: number | null }[];
  warnings: string[];
}

const A4: [number, number] = [595.28, 841.89];
const M = 36;
const NAVY = rgb(0.043, 0.122, 0.227);
const GREY = rgb(0.4, 0.4, 0.45);
const ROWS_PER_INDEX_PAGE = 28;

/** Standard PDF fonts only cover WinAnsi; replace anything else rather than fail. */
export function safe(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7E]/g, '?');
}

function truncate(font: PDFFont, s: string, size: number, max: number): string {
  let t = safe(s);
  while (t.length > 1 && font.widthOfTextAtSize(t, size) > max) t = t.slice(0, -2) + '…'.replace('…', '.');
  return t;
}

export async function buildJoiningPack(items: PackItem[], o: PackOptions): Promise<PackResult> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(safe(`Joining documents - ${o.holderName}`));
  pdf.setCreator('SeafarerVault');
  pdf.setProducer('SeafarerVault');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const warnings: string[] = [];

  const indexPages = Math.max(1, Math.ceil(items.length / ROWS_PER_INDEX_PAGE));
  const front = 1 + indexPages;
  const firstPage: (number | null)[] = [];

  // Content pages first; cover and index are inserted at the front afterwards.
  for (const item of items) {
    const before = pdf.getPageCount();
    for (const p of item.pages) {
      try {
        if (p.kind === 'pdf') {
          const src = await PDFDocument.load(p.bytes, { ignoreEncryption: false });
          const copied = await pdf.copyPages(src, src.getPageIndices());
          copied.forEach((c) => pdf.addPage(c));
        } else {
          const img = p.kind === 'jpeg' ? await pdf.embedJpg(p.bytes) : await pdf.embedPng(p.bytes);
          const page = pdf.addPage(A4);
          const box = { w: A4[0] - 2 * M, h: A4[1] - 2 * M - 40 };
          const s = Math.min(box.w / img.width, box.h / img.height, 1.5);
          const w = img.width * s;
          const h = img.height * s;
          page.drawText(truncate(bold, item.title, 11, box.w), { x: M, y: A4[1] - M - 4, size: 11, font: bold, color: NAVY });
          page.drawImage(img, { x: (A4[0] - w) / 2, y: M + 24 + (box.h - h) / 2, width: w, height: h });
        }
      } catch {
        warnings.push(`A page of "${item.title}" could not be added (unsupported or protected file).`);
      }
    }
    const added = pdf.getPageCount() - before;
    firstPage.push(added ? front + before + 1 : null);
    if (!added) warnings.push(`"${item.title}" has no pages and appears in the index only.`);
  }

  // Cover.
  const cover = pdf.insertPage(0, A4);
  let y = A4[1] - 140;
  cover.drawRectangle({ x: 0, y: A4[1] - 90, width: A4[0], height: 90, color: NAVY });
  cover.drawText('Joining documents', { x: M, y: A4[1] - 58, size: 26, font: bold, color: rgb(1, 1, 1) });
  cover.drawText(safe(o.holderName), { x: M, y, size: 18, font: bold, color: NAVY });
  y -= 24;
  if (o.holderRank) {
    cover.drawText(safe(o.holderRank), { x: M, y, size: 13, font, color: GREY });
    y -= 20;
  }
  cover.drawText(`Prepared ${o.generatedOn} · ${items.length} documents`, { x: M, y, size: 11, font, color: GREY });
  cover.drawText(
    'Copies prepared by the holder with SeafarerVault for verification. Not certified copies.',
    { x: M, y: M + 30, size: 9, font, color: GREY },
  );

  // Index.
  for (let ip = 0; ip < indexPages; ip++) {
    const page = pdf.insertPage(1 + ip, A4);
    let iy = A4[1] - M - 10;
    page.drawText(ip === 0 ? 'Index' : 'Index (continued)', { x: M, y: iy, size: 16, font: bold, color: NAVY });
    iy -= 28;
    const cols = [M, M + 250, M + 390, A4[0] - M - 40];
    ['Document', 'Number', 'Valid until', 'Page'].forEach((h, i) => page.drawText(h, { x: cols[i], y: iy, size: 9, font: bold, color: GREY }));
    iy -= 18;
    for (let i = ip * ROWS_PER_INDEX_PAGE; i < Math.min(items.length, (ip + 1) * ROWS_PER_INDEX_PAGE); i++) {
      const it = items[i];
      page.drawText(truncate(font, it.title, 10, 240), { x: cols[0], y: iy, size: 10, font });
      page.drawText(truncate(font, o.hideNumbers ? 'Hidden' : it.number ?? '-', 10, 130), { x: cols[1], y: iy, size: 10, font });
      page.drawText(it.expiry ?? 'No expiry', { x: cols[2], y: iy, size: 10, font });
      page.drawText(firstPage[i] ? String(firstPage[i]) : '-', { x: cols[3], y: iy, size: 10, font });
      iy -= 24;
    }
  }

  // Footer and watermark on every page.
  const total = pdf.getPageCount();
  pdf.getPages().forEach((page: PDFPage, i) => {
    const { width, height } = page.getSize();
    const footer = `${safe(o.holderName)} · Page ${i + 1} of ${total}`;
    page.drawText(footer, { x: M, y: 16, size: 8, font, color: GREY });
    if (o.watermark) {
      const text = safe(o.watermark);
      const size = Math.min(36, (Math.hypot(width, height) * 0.8) / Math.max(1, font.widthOfTextAtSize(text, 1)));
      page.drawText(text, {
        x: width * 0.12, y: height * 0.2, size, font: bold, color: rgb(0.8, 0.1, 0.1), opacity: 0.18, rotate: degrees(Math.atan2(height, width) * (180 / Math.PI)),
      });
    }
  });

  const bytes = await pdf.save({ useObjectStreams: true });
  return { bytes, pageCount: total, index: items.map((it, i) => ({ title: it.title, firstPage: firstPage[i] })), warnings };
}

/** Size targets for sharing. Email providers commonly cap attachments around 20–25 MB. */
export const SIZE_TARGETS = {
  EMAIL: { label: 'Email (smaller)', maxPx: 1600, quality: 0.6, warnBytes: 10 * 1024 * 1024 },
  HIGH: { label: 'High quality', maxPx: 2400, quality: 0.85, warnBytes: 20 * 1024 * 1024 },
} as const;
export type SizeTarget = keyof typeof SIZE_TARGETS;
