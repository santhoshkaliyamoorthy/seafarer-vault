import { Directory, File, Paths } from 'expo-file-system';

import type { BlobStore } from '@/src/security/ports';

const VAULT_DIR = 'vault';

function dir(): Directory {
  const d = new Directory(Paths.document, VAULT_DIR);
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

/** Encrypted blobs under documentDirectory/vault. Names are opaque UUIDs. */
export const expoBlobStore: BlobStore = {
  async write(name, data) {
    const f = new File(dir(), name);
    f.create({ overwrite: true });
    await f.write(data);
  },
  async read(name) {
    return new File(dir(), name).bytes();
  },
  async delete(name) {
    const f = new File(dir(), name);
    if (f.exists) f.delete();
  },
  exists(name) {
    return new File(dir(), name).exists;
  },
};

/** Removes any decrypted temp files (share/preview). Call at launch and when the app goes to the background. */
export function wipePlaintextCache(): void {
  const d = new Directory(Paths.cache, 'sv-plain');
  if (d.exists) d.delete();
}

export function plaintextCacheFile(name: string): File {
  const d = new Directory(Paths.cache, 'sv-plain');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return new File(d, name);
}

/** Deletes the whole encrypted vault directory. */
export function wipeVaultFiles(): void {
  const d = new Directory(Paths.document, VAULT_DIR);
  if (d.exists) d.delete();
}
