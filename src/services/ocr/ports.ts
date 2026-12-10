/** Scanning and on-device text recognition, behind ports so the flow can be tested without native modules. */

export interface ScannedPage {
  /** file:// URI of a cropped page image in the app's cache. */
  uri: string;
}

export interface DocumentScanner {
  /** Opens the camera scanner. Resolves to null when the user cancels. */
  scan(maxPages: number): Promise<ScannedPage[] | null>;
}

export interface TextRecognizer {
  /** Runs on-device OCR. Never sends the image anywhere. */
  recognize(uri: string): Promise<string>;
}

export class ScannerUnavailableError extends Error {
  constructor() {
    super('Scanning needs the SeafarerVault app build. It is not available in Expo Go. You can still add the contract by hand.');
  }
}
