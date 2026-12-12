/** Finds debug output left in C++ lines added this session (from a unified diff). */
import path from 'node:path';

const CPP_EXTENSIONS = new Set(['.h', '.hpp', '.cpp', '.inl']);
const ALLOW_MARK = 'ecu:allow-debug';
const LEFTOVERS = [
  { label: 'LogTemp', pattern: /\bLogTemp\b/ },
  { label: 'AddOnScreenDebugMessage', pattern: /\bAddOnScreenDebugMessage\s*\(/ },
  { label: 'DrawDebug', pattern: /\bDrawDebug[A-Z]\w*\s*\(/ },
  { label: 'LowLevelOutputDebugString', pattern: /\bLowLevelOutputDebugString\w*\s*\(/ },
  { label: 'printf', pattern: /(?<![\w:])printf\s*\(/ },
  { label: 'std::cout', pattern: /\bstd::cout\b/ },
];

/** { file: [{ line, text }] } for every added line in a unified diff. */
export function parseAddedLines(diff) {
  const added = {};
  let file = null;
  let next = 0;
  for (const raw of String(diff ?? '').split('\n')) {
    if (raw.startsWith('+++ ')) {
      const target = raw.slice(4).trim();
      file = target === '/dev/null' ? null : target.replace(/^b\//, '');
      if (file) added[file] = added[file] ?? [];
    } else if (raw.startsWith('@@')) {
      next = Number(raw.match(/\+(\d+)/)?.[1] ?? 0);
    } else if (raw.startsWith('+') && file) {
      added[file].push({ line: next, text: raw.slice(1) });
      next += 1;
    } else if (raw.startsWith(' ')) {
      next += 1;
    }
  }
  return added;
}

function isComment(text) {
  const trimmed = text.trim();
  return trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*');
}

/** [{ file, line, pattern, text }] for debug output in added C++ lines without the allow mark. */
export function findDebugLeftovers(addedByFile) {
  const hits = [];
  for (const [file, lines] of Object.entries(addedByFile)) {
    if (!CPP_EXTENSIONS.has(path.extname(file).toLowerCase())) continue;
    for (const { line, text } of lines) {
      if (text.includes(ALLOW_MARK) || isComment(text)) continue;
      const found = LEFTOVERS.find(({ pattern }) => pattern.test(text));
      if (found) hits.push({ file, line, pattern: found.label, text: text.trim() });
    }
  }
  return hits;
}
