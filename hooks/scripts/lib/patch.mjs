/**
 * Reads the patch format Codex's apply_patch tool uses, so the hooks can see which files a patch
 * touches and which lines it adds or removes:
 *   *** Begin Patch / *** Add File: p / *** Update File: p / *** Move to: p / *** Delete File: p / *** End Patch
 */

const FILE_HEADER = /^\*\*\* (Add|Update|Delete) File: (.+)$/;
const MOVE_HEADER = /^\*\*\* Move to: (.+)$/;
const PATCH_START = '*** Begin Patch';

/** [{ kind: 'add'|'update'|'delete', file, moveTo, added: [lines], removed: [lines] }] */
export function parsePatch(text) {
  const files = [];
  let current = null;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const header = FILE_HEADER.exec(line);
    if (header) {
      current = { kind: header[1].toLowerCase(), file: header[2].trim(), moveTo: null, added: [], removed: [] };
      files.push(current);
      continue;
    }
    if (!current || line.startsWith('*** End')) continue;
    const move = MOVE_HEADER.exec(line);
    if (move) current.moveTo = move[1].trim();
    else if (line.startsWith('+')) current.added.push(line.slice(1));
    else if (line.startsWith('-')) current.removed.push(line.slice(1));
  }
  return files;
}

/** The patch text inside a tool input of unknown shape (a string, or a field or array holding one), or null. */
export function findPatchText(value, depth = 0) {
  if (typeof value === 'string') return value.includes(PATCH_START) ? value : null;
  if (depth > 3 || value === null || typeof value !== 'object') return null;
  for (const item of Object.values(value)) {
    const found = findPatchText(item, depth + 1);
    if (found) return found;
  }
  return null;
}
