/**
 * Interfaces for the security and storage primitives, so domain services can
 * be tested in Node with real crypto and an in-memory store.
 */
export interface Cipher {
  /** Returns nonce || ciphertext || tag (AES-256-GCM). */
  encrypt(plaintext: Uint8Array): Promise<Uint8Array>;
  /** Throws if the data was tampered with or the key is wrong. */
  decrypt(sealed: Uint8Array): Promise<Uint8Array>;
}

export interface Hasher {
  sha256Hex(data: Uint8Array): Promise<string>;
}

export interface BlobStore {
  write(name: string, data: Uint8Array): Promise<void>;
  read(name: string): Promise<Uint8Array>;
  delete(name: string): Promise<void>;
  exists(name: string): boolean;
}
