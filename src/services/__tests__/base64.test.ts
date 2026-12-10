/// <reference types="node" />
import { toBase64 } from '../vault';

jest.mock('expo-document-picker', () => ({}));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-sharing', () => ({}));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-secure-store', () => ({}));
jest.mock('expo-crypto', () => ({}));
jest.mock('../expoBlobStore', () => ({}));

test.each(['', 'f', 'fo', 'foo', 'foob', 'fooba', 'foobar', 'ÿþ binary'])('base64 of %p matches Node', (s) => {
  const b = new Uint8Array(Buffer.from(s, 'latin1'));
  expect(toBase64(b)).toBe(Buffer.from(b).toString('base64'));
});
