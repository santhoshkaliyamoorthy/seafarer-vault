/**
 * Encrypted backup container (.svbackup).
 *
 *   "SVB1" | u32 headerLength | header JSON (plaintext: format, KDF params, salt, dates)
 *   then sections: u32 length | AES-256-GCM sealed bytes (nonce | ciphertext | tag)
 *   Section 0 is the manifest (tables + file list); each following section is one file.
 *
 * The key comes from the user's passphrase with scrypt (@noble/hashes, audited,
 * MIT). AES-GCM comes from the platform (expo-crypto). No custom cryptography.
 */
export const MAGIC = [0x53, 0x56, 0x42, 0x31]; // "SVB1"
export const FORMAT = 'seafarervault-backup';
export const FORMAT_VERSION = 1;
/** scrypt cost. N = 2^15, r = 8, p = 1 (~32 MB, interactive-login strength). */
export const SCRYPT = { N: 1 << 15, r: 8, p: 1, dkLen: 32 } as const;
export const MIN_PASSPHRASE = 10;

export interface BackupHeader {
  format: typeof FORMAT;
  version: number;
  kdf: { name: 'scrypt'; N: number; r: number; p: number; salt: string };
  createdAt: string;
  schemaVersion: number;
  sections: number;
}

export class BackupError extends Error {}

const u32 = (n: number) => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n, false);
  return b;
};

export function writeContainer(header: BackupHeader, sections: Uint8Array[]): Uint8Array {
  const h = new TextEncoder().encode(JSON.stringify(header));
  const parts = [Uint8Array.from(MAGIC), u32(h.length), h, ...sections.flatMap((s) => [u32(s.length), s])];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function readContainer(bytes: Uint8Array): { header: BackupHeader; sections: Uint8Array[] } {
  if (bytes.length < 8 || MAGIC.some((m, i) => bytes[i] !== m)) throw new BackupError('This is not a SeafarerVault backup file.');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const hl = dv.getUint32(4, false);
  if (hl > 64 * 1024 || 8 + hl > bytes.length) throw new BackupError('The backup file is damaged.');
  let header: BackupHeader;
  try {
    header = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + hl)));
  } catch {
    throw new BackupError('The backup file is damaged.');
  }
  if (header.format !== FORMAT || typeof header.version !== 'number') throw new BackupError('This is not a SeafarerVault backup file.');
  if (header.version > FORMAT_VERSION) throw new BackupError('This backup was made by a newer version of SeafarerVault. Update the app first.');
  const k = header.kdf;
  if (!k || k.name !== 'scrypt' || k.N > 1 << 20 || k.N < 1 << 14 || k.r > 16 || k.p > 4 || typeof k.salt !== 'string') {
    throw new BackupError('The backup file uses unsupported settings.');
  }
  const sections: Uint8Array[] = [];
  let o = 8 + hl;
  while (o < bytes.length) {
    if (o + 4 > bytes.length) throw new BackupError('The backup file is damaged.');
    const len = dv.getUint32(o, false);
    o += 4;
    if (o + len > bytes.length) throw new BackupError('The backup file is damaged.');
    sections.push(bytes.subarray(o, o + len));
    o += len;
  }
  if (sections.length !== header.sections) throw new BackupError('The backup file is incomplete.');
  return { header, sections };
}
