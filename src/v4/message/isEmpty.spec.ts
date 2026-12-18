import { isEmpty } from './isEmpty';

describe('isEmpty', () => {
  it('returns false for nullish and primitive values', () => {
    expect(isEmpty(null)).toBe(false);
    expect(isEmpty(undefined)).toBe(false);
    expect(isEmpty(0)).toBe(false);
    expect(isEmpty(false)).toBe(false);
  });

  it('returns true for empty values and false for non-empty values', () => {
    expect(isEmpty('')).toBe(true);
    expect(isEmpty('value')).toBe(false);
    expect(isEmpty([])).toBe(true);
    expect(isEmpty([1])).toBe(false);
    expect(isEmpty({})).toBe(true);
    expect(isEmpty({ a: 1 })).toBe(false);
    expect(isEmpty(new Map())).toBe(true);
    expect(isEmpty(new Set())).toBe(true);
    expect(isEmpty(Buffer.alloc(0))).toBe(true);
    expect(isEmpty(Buffer.from('content'))).toBe(false);
  });
});
