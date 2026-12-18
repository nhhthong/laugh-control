/**
 * Shared validation helpers for @forge/kvs storage modules.
 */

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function requireNonEmptyString(value, fieldName) {
  if (!isNonEmptyString(value)) {
    throw new Error(`${fieldName} must be a non-empty string`);
  }
  return value.trim();
}

export function normalizeStringArray(value, fieldName, { allowEmpty = false } = {}) {
  if (!Array.isArray(value)) {
    throw new Error(`${fieldName} must be an array`);
  }
  if (!allowEmpty && value.length === 0) {
    throw new Error(`${fieldName} must be a non-empty array`);
  }
  return value.map((item, idx) =>
    requireNonEmptyString(item, `${fieldName}[${idx}]`)
  );
}
