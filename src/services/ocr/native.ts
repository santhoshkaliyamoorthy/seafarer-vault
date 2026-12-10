/**
 * Native adapters: Google ML Kit text recognition (on-device, Latin script) and
 * the platform document scanner (VisionKit on iOS, ML Kit Document Scanner on
 * Android). Both run on the phone; no image or text leaves the device.
 *
 * The modules are loaded lazily so the app still starts in Expo Go, where they
 * are missing; the scan screen then explains that and offers manual entry.
 */
import { type DocumentScanner, ScannerUnavailableError, type TextRecognizer } from './ports';

type ScannerModule = typeof import('react-native-document-scanner-plugin').default;
type OcrModule = typeof import('@react-native-ml-kit/text-recognition').default;

function load<T>(get: () => T): T {
  try {
    const m = get();
    if (!m) throw new ScannerUnavailableError();
    return m;
  } catch {
    throw new ScannerUnavailableError();
  }
}

export const nativeScanner: DocumentScanner = {
  async scan(maxPages) {
    // Lazy require: the native module is missing in Expo Go, and a static import would crash at startup.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const scanner = load<ScannerModule>(() => require('react-native-document-scanner-plugin').default);
    const res = await scanner.scanDocument({ maxNumDocuments: maxPages, croppedImageQuality: 90 });
    if (res.status !== 'success' || !res.scannedImages?.length) return null;
    return res.scannedImages.map((uri) => ({ uri: uri.startsWith('file://') || uri.startsWith('content://') ? uri : `file://${uri}` }));
  },
};

export const nativeRecognizer: TextRecognizer = {
  async recognize(uri) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ocr = load<OcrModule>(() => require('@react-native-ml-kit/text-recognition').default);
    const r = await ocr.recognize(uri);
    return r?.text ?? '';
  },
};
