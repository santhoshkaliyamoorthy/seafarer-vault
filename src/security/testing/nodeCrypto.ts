/// <reference types="node" />
/** Test-only: real AES-256-GCM and SHA-256 from Node, same layout as expo-crypto (nonce | ciphertext | tag). */
import type { BlobStore, Cipher, Hasher } from '../ports';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const nodeCrypto = require('node:crypto');

export function nodeCipher(key: Uint8Array = nodeCrypto.randomBytes(32)): Cipher {
  return {
    async encrypt(plaintext) {
      const iv = nodeCrypto.randomBytes(12);
      const c = nodeCrypto.createCipheriv('aes-256-gcm', key, iv);
      const ct = Buffer.concat([c.update(plaintext), c.final()]);
      return new Uint8Array(Buffer.concat([iv, ct, c.getAuthTag()]));
    },
    async decrypt(sealed) {
      const b = Buffer.from(sealed);
      const d = nodeCrypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
      d.setAuthTag(b.subarray(b.length - 16));
      return new Uint8Array(Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]));
    },
  };
}

export const nodeHasher: Hasher = {
  async sha256Hex(data) {
    return nodeCrypto.createHash('sha256').update(data).digest('hex');
  },
};

export function memoryStore(): BlobStore & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  return {
    files,
    async write(n, d) {
      files.set(n, d);
    },
    async read(n) {
      const f = files.get(n);
      if (!f) throw new Error(`missing ${n}`);
      return f;
    },
    async delete(n) {
      files.delete(n);
    },
    exists: (n) => files.has(n),
  };
}
