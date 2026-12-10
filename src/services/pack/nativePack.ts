/**
 * Native parts of the joining pack: image resizing with expo-image-manipulator,
 * writing the PDF to the plaintext cache, and sharing it. The cache file is
 * deleted after sharing, and the whole cache is wiped when the app goes to the
 * background.
 */
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';

import { SIZE_TARGETS } from '@/src/domain/pack/joiningPack';

import { plaintextCacheFile } from '../expoBlobStore';
import type { ImagePrep } from './assemble';

let n = 0;

export const nativeImagePrep: ImagePrep = {
  async prepare(bytes, mime, target) {
    const t = SIZE_TARGETS[target];
    const ext = mime === 'image/png' ? 'png' : mime === 'image/heic' ? 'heic' : 'jpg';
    const src = plaintextCacheFile(`pack-src-${Date.now()}-${n++}.${ext}`);
    src.create({ overwrite: true });
    src.write(bytes);
    try {
      const ctx = ImageManipulator.manipulate(src.uri);
      const img = await ctx.renderAsync();
      if (img.width > t.maxPx || img.height > t.maxPx) {
        ctx.resize(img.width >= img.height ? { width: t.maxPx } : { height: t.maxPx });
      }
      const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: t.quality });
      const f = new File(out.uri);
      const data = await f.bytes();
      if (f.exists) f.delete(); // the manipulator's output is plaintext too
      return { kind: 'jpeg', bytes: data };
    } finally {
      if (src.exists) src.delete();
    }
  },
};

export async function sharePackPdf(bytes: Uint8Array, fileName: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const safeName = fileName.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 60) || 'joining-documents';
  const f = plaintextCacheFile(`${safeName}.pdf`);
  f.create({ overwrite: true });
  f.write(bytes);
  try {
    await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share joining documents' });
  } finally {
    if (f.exists) f.delete();
  }
}
