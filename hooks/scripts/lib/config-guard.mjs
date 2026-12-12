/**
 * Blocks edits that weaken the project's checks instead of fixing the code: turning compiler
 * warnings off or down, suppression pragmas, NOLINT, and changes to an existing clang-format/tidy
 * config. A scoped deprecation shim (PRAGMA_DISABLE_ and PRAGMA_ENABLE_DEPRECATION_WARNINGS added
 * together) is allowed, because Epic uses it around UE_DEPRECATED code.
 */
import fs from 'node:fs';
import path from 'node:path';

const ALLOW_ENV = 'ECU_ALLOW_CONFIG_EDITS';
const CHECKED_EXTENSIONS = new Set(['.cs', '.h', '.hpp', '.cpp', '.inl', '.ini']);
const PROTECTED_CONFIGS = new Set(['.clang-format', '_clang-format', '.clang-tidy']);
const DEPRECATION_OFF = /\bPRAGMA_DISABLE_DEPRECATION_WARNINGS\b/g;
const DEPRECATION_ON = /\bPRAGMA_ENABLE_DEPRECATION_WARNINGS\b/g;
const WEAKENERS = [
  { label: 'bWarningsAsErrors = false', pattern: /bWarningsAsErrors\s*=\s*false/gi },
  { label: 'WarningLevel.Off', pattern: /=\s*WarningLevel\.Off\b/g },
  { label: 'bEnableUndefinedIdentifierWarnings = false', pattern: /bEnableUndefinedIdentifierWarnings\s*=\s*false/gi },
  { label: '#pragma warning(disable/push 0/suppress)', pattern: /#\s*pragma\s+warning\s*\(\s*(?:disable|suppress|push\s*,\s*0)/g },
  { label: '__pragma(warning(...))', pattern: /__pragma\s*\(\s*warning\s*\(\s*(?:disable|suppress|push\s*,\s*0)/g },
  { label: 'PRAGMA_DISABLE_..._WARNINGS', pattern: /\bPRAGMA_DISABLE_(?!DEPRECATION_)\w*WARNINGS\b/g },
  { label: 'clang/GCC diagnostic ignored', pattern: /(?:#\s*pragma\s+|_Pragma\s*\(\s*")(?:clang|GCC)\s+diagnostic\s+ignored/g },
  { label: 'NOLINT', pattern: /\bNOLINT/g },
];

function count(text, pattern) {
  return typeof text === 'string' ? (text.match(pattern) ?? []).length : 0;
}

function added(pairs, pattern) {
  return pairs.reduce((sum, pair) => sum + count(pair.after, pattern) - count(pair.before, pattern), 0);
}

export function readFileOrNull(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

/** [{ before, after }] text pairs the tool call would replace. */
function changes(toolName, toolInput, readFile) {
  if (toolName === 'Edit') return [{ before: toolInput.old_string, after: toolInput.new_string }];
  if (toolName === 'MultiEdit' && Array.isArray(toolInput.edits)) {
    return toolInput.edits.map((edit) => ({ before: edit.old_string, after: edit.new_string }));
  }
  if (toolName === 'Write') return [{ before: readFile(toolInput.file_path) ?? '', after: toolInput.content }];
  return [];
}

function weakenersIn(pairs) {
  const found = WEAKENERS.filter(({ pattern }) => added(pairs, pattern) > 0).map(({ label }) => label);
  if (added(pairs, DEPRECATION_OFF) > added(pairs, DEPRECATION_ON)) {
    found.push('PRAGMA_DISABLE_DEPRECATION_WARNINGS without a matching PRAGMA_ENABLE_DEPRECATION_WARNINGS');
  }
  if (added(pairs, /WarningLevel\.Error\b/g) < 0 && added(pairs, /WarningLevel\.Warning\b/g) > 0) {
    found.push('WarningLevel.Error lowered to WarningLevel.Warning');
  }
  return found;
}

const blocked = (reason) => ({
  blocked: true,
  reason: `${reason} Fix the code instead. If the user explicitly wants this change, they can set ${ALLOW_ENV}=1.`,
});

/** { blocked: false } or { blocked: true, reason }. Covers Claude's file-edit tools only, not shell commands. */
export function checkWeakening({ toolName, toolInput, readFile = readFileOrNull, env }) {
  const file = toolInput?.file_path;
  if (typeof file !== 'string' || env[ALLOW_ENV] === '1') return { blocked: false };
  const name = path.basename(file);
  if (PROTECTED_CONFIGS.has(name.toLowerCase()) && readFile(file) !== null) {
    return blocked(`ECU blocked a change to ${name}: it sets the project's formatting and lint rules.`);
  }
  if (!CHECKED_EXTENSIONS.has(path.extname(file).toLowerCase())) return { blocked: false };
  const found = weakenersIn(changes(toolName, toolInput, readFile));
  if (found.length === 0) return { blocked: false };
  return blocked(`ECU blocked an edit to ${name} that turns checks off (${found.join(', ')}).`);
}
