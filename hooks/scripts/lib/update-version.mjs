export const PACKAGE = '@mrbusysky/ecu';
export const REPO = 'mrbusysky/ecu';

// ECU releases use a numeric core with optional prerelease identifiers. Build metadata is excluded.
/**
 * @param {unknown} value
 * @returns {string}
 */
export function version(value) {
  const invalid = 'Invalid ECU version. Use X.Y.Z or X.Y.Z-beta.1.';
  if (typeof value !== 'string' || value.length >= 128) throw new Error(invalid);
  const parts = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.-]+))?$/.exec(value);
  if (!parts || parts[4]?.split('.').some((p) => !p || /_|^0\d+$/.test(p))) {
    throw new Error(invalid);
  }
  return value;
}

/** @param {string} value */
function identifiers(value) {
  const checked = version(value);
  const dash = checked.indexOf('-');
  const core = dash < 0 ? checked : checked.slice(0, dash);
  return [...core.split('.'), ...(dash < 0 ? [null] : checked.slice(dash + 1).split('.'))];
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compare(a, b) {
  const left = identifiers(a);
  const right = identifiers(b);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const x = left[i],
      y = right[i];
    if (x === undefined || y === undefined) throw new Error('Missing version identifier');
    if (x === y) continue;
    if (x === null || y === null) return x === null ? 1 : -1;
    const numeric = [x, y].map((p) => /^\d+$/.test(p));
    if (numeric[0] !== numeric[1]) return numeric[0] ? -1 : 1;
    if (numeric[0]) return BigInt(x) > BigInt(y) ? 1 : -1;
    return x > y ? 1 : -1;
  }
  return left.length - right.length;
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
export const newer = (a, b) => compare(a, b) > 0;
