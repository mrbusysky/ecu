/** Small helpers for reading C++ text without a compiler: comments, brackets, class scopes. */

const SKIPPABLE_BEFORE_NAME = /^\s*(?:\w+_API\b|(?:UE_DEPRECATED|DEPRECATED|alignas|UE_DEPRECATED_FORGAME)\s*\()/;

function skipString(text, i, quote) {
  let j = i + 1;
  while (j < text.length && text[j] !== quote && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
  return j;
}

/**
 * Blanks out comments, string contents and character literals, keeping every newline (and every
 * offset) so line numbers and positions stay right.
 */
export function stripCode(text) {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const two = text.slice(i, i + 2);
    if (two === '//') {
      let j = i;
      while (j < text.length && text[j] !== '\n') j += 1;
      out += ' '.repeat(j - i);
      i = j - 1;
    } else if (two === '/*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end === -1 ? text.length : end + 2;
      out += text.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop - 1;
    } else if (text[i] === '"' || (text[i] === "'" && !/\w/.test(text[i - 1] ?? ''))) {
      const j = skipString(text, i, text[i]);
      out += text[i] + ' '.repeat(Math.max(0, j - i - 1)) + (text[j] ?? '');
      i = j;
    } else {
      out += text[i];
    }
  }
  return out;
}

/** Index just past the bracket that closes the one at `open`. */
export function closePair(text, open, opener, closer) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === opener) depth += 1;
    if (text[i] === closer && --depth === 0) return i + 1;
  }
  return text.length;
}

/**
 * Splits on commas that are not inside (), {}, [] or, when `angles` is true, template <>.
 * Enum bodies pass angles = false, because `1 << 2` is a shift, not a template.
 */
export function splitTopLevel(text, { angles = true } = {}) {
  const openers = angles ? '(<{[' : '({[';
  const closers = angles ? ')>}]' : ')}]';
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (openers.includes(text[i])) depth += 1;
    if (closers.includes(text[i])) depth -= 1;
    if (text[i] === ',' && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

/** { name, end } for the type name after `class`/`struct` (skipping export macros, UE_DEPRECATED(...), alignas(...)); `end` is the offset just past the name. */
export function typeHead(rest, keyword) {
  const head = rest.match(new RegExp(`^\\s*${keyword}\\b`));
  if (!head) return null;
  let offset = head[0].length;
  for (let guard = 0; guard < 8; guard += 1) {
    const skip = rest.slice(offset).match(SKIPPABLE_BEFORE_NAME);
    if (!skip) break;
    const open = skip[0].endsWith('(') ? offset + skip[0].length - 1 : -1;
    offset = open === -1 ? offset + skip[0].length : closePair(rest, open, '(', ')');
  }
  const name = rest.slice(offset).match(/^\s*([A-Za-z_]\w*)/);
  return name ? { name: name[1], end: offset + name[0].length } : null;
}

export function typeNameAfter(rest, keyword) {
  return typeHead(rest, keyword)?.name ?? null;
}

/** [{ name, start, end }] for every class or struct body, reflected or not (interfaces' I classes too). */
export function scopesOf(text) {
  const scopes = [];
  for (const match of text.matchAll(/(?<!\benum\s+)\b(class|struct)\b/g)) {
    const head = typeHead(text.slice(match.index), match[1]);
    if (!head) continue;
    const afterName = match.index + head.end;
    const stop = text.slice(afterName).search(/[;{()]/);
    if (stop === -1 || text[afterName + stop] !== '{') continue;
    const open = afterName + stop;
    scopes.push({ name: head.name, start: open, end: closePair(text, open, '{', '}') });
  }
  return scopes;
}
