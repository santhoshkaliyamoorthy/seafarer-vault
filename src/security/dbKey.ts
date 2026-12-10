/** Pure helpers for the database key, testable without native modules. */
export type DbEncryption = { status: 'ENCRYPTED'; cipherVersion: string } | { status: 'UNAVAILABLE' } | { status: 'UNKNOWN' };

export interface KeyableDb {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
}

/** Raw-key form of PRAGMA key. Only a 64-character lowercase hex string is accepted, so nothing can be injected. */
export function keyPragma(hex: string): string {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error('Invalid database key');
  return `PRAGMA key = "x'${hex}'";`;
}
