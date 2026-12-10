import { keyPragma } from '../dbKey';
import { constantTimeEqual, lockoutMs, shouldLock, validPin } from '../lock';

describe('PIN rules', () => {
  test.each([
    ['1234', 'sequence'], ['0000', 'repeated'], ['12', '4 to 8'], ['12a4', '4 to 8'], ['123456789', '4 to 8'], ['9876', 'sequence'],
  ])('%s is refused (%s)', (pin, why) => expect(validPin(pin)).toMatch(new RegExp(why === 'sequence' ? 'sequence' : why === 'repeated' ? 'repeated' : '4 to 8')));
  test.each(['2580', '739164', '19902811'])('%s is accepted', (pin) => expect(validPin(pin)).toBeNull());
});

describe('lockout', () => {
  test('free attempts, then 30 s doubling, capped at an hour', () => {
    expect([0, 4].map(lockoutMs)).toEqual([0, 0]);
    expect([5, 6, 7].map(lockoutMs)).toEqual([30_000, 60_000, 120_000]);
    expect(lockoutMs(50)).toBe(3_600_000);
  });
});

describe('auto-lock', () => {
  test('locks only when enabled and away long enough', () => {
    expect(shouldLock(false, 0, 999_999, 60)).toBe(false);
    expect(shouldLock(true, null, 999_999, 60)).toBe(false);
    expect(shouldLock(true, 1_000, 61_000, 60)).toBe(true);
    expect(shouldLock(true, 1_000, 60_999, 60)).toBe(false);
    expect(shouldLock(true, 1_000, 1_000, 0)).toBe(true);
  });
});

test('constant-time compare', () => {
  expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
  expect(constantTimeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
  expect(constantTimeEqual(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false);
});

describe('database key pragma', () => {
  test('accepts only a 64-char hex key', () => {
    expect(keyPragma('a'.repeat(64))).toBe(`PRAGMA key = "x'${'a'.repeat(64)}'";`);
    expect(() => keyPragma(`${'a'.repeat(63)}'`)).toThrow();
    expect(() => keyPragma(`a'; DROP TABLE x; --${'a'.repeat(40)}`)).toThrow();
    expect(() => keyPragma('A'.repeat(64))).toThrow();
  });
});
