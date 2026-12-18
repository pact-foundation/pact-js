export function isEmpty(value: unknown): boolean {
  if (value == null) {
    return true;
  }
  if (typeof value === 'string' || Array.isArray(value)) {
    return value.length === 0;
  }
  if (value instanceof Map || value instanceof Set) {
    return value.size === 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value).length === 0;
  }
  return true;
}

export function omitKeys<T extends object>(
  obj: T,
  ...keysToOmit: string[]
): Record<string, unknown> {
  const omitted = new Set(keysToOmit);
  return Object.fromEntries(
    Object.entries(obj).filter(([key]) => !omitted.has(key)),
  );
}
