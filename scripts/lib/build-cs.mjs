/**
 * Reads module dependencies from a Build.cs file without running it: the string names passed to
 * Public/Private DependencyModuleNames and IncludePathModuleNames (Add or AddRange), and whether
 * each one sits inside an editor-only condition (`if (Target.bBuildEditor)`).
 */
import { stripCode, closePair } from './cpp-text.mjs';

const DEPENDENCY_CALL = /\b(Public|Private)(Dependency|IncludePath)ModuleNames\s*\.\s*(?:AddRange|Add)\s*\(/g;
const EDITOR_TEST = /\bTarget\s*\.\s*bBuildEditor\b|\bTarget\s*\.\s*Type\s*==\s*TargetType\s*\.\s*Editor\b/;
const NEGATED_TEST = /!\s*Target\s*\.\s*bBuildEditor|bBuildEditor\s*(?:==\s*false|!=\s*true)|!=\s*TargetType\s*\.\s*Editor/;

/** True when an `if` condition holds only for editor builds. */
export function isEditorCondition(condition) {
  return EDITOR_TEST.test(condition) && !NEGATED_TEST.test(condition) && !condition.includes('||');
}

/** The condition of an `if (...)` whose closing parenthesis is at `close`, or null. */
function ifConditionEndingAt(code, close) {
  let depth = 0;
  for (let i = close; i >= 0; i -= 1) {
    if (code[i] === ')') depth += 1;
    if (code[i] === '(' && --depth === 0) {
      return /\bif\s*$/.test(code.slice(Math.max(0, i - 12), i)) ? code.slice(i + 1, close) : null;
    }
  }
  return null;
}

/** Conditions of the `if` blocks around `pos`, braced or not. */
function enclosingConditions(code, pos) {
  const conditions = [];
  const opens = [];
  for (let i = 0; i < pos; i += 1) {
    if (code[i] === '{') opens.push(i);
    if (code[i] === '}') opens.pop();
  }
  for (const open of opens) {
    const before = code.slice(0, open).trimEnd();
    if (before.endsWith(')')) conditions.push(ifConditionEndingAt(code, before.length - 1));
  }
  const statementStart = Math.max(code.lastIndexOf(';', pos), code.lastIndexOf('{', pos), code.lastIndexOf('}', pos));
  const head = code.slice(statementStart + 1, pos);
  const unbraced = /^\s*(?:else\s+)?if\s*\(/.exec(head);
  if (unbraced) {
    const openParen = statementStart + 1 + unbraced[0].length - 1;
    const close = closePair(code, openParen, '(', ')') - 1;
    if (close < pos) conditions.push(code.slice(openParen + 1, close));
  }
  return conditions.filter((condition) => condition !== null);
}

/** String literal values between `start` and `end`, read from the original text. */
function stringsIn(text, code, start, end) {
  const values = [];
  for (let i = start; i < end; i += 1) {
    if (code[i] !== '"') continue;
    const close = code.indexOf('"', i + 1);
    if (close === -1 || close > end) break;
    values.push({ value: text.slice(i + 1, close), offset: i });
    i = close;
  }
  return values;
}

function lineAt(text, offset) {
  let line = 1;
  for (let i = 0; i < offset; i += 1) if (text[i] === '\n') line += 1;
  return line;
}

/**
 * [{ name, scope: 'public'|'private', kind: 'link'|'include', editorOnly, line }] for every module
 * name a Build.cs adds to its dependency lists.
 */
export function parseBuildCs(text) {
  const code = stripCode(text);
  const result = [];
  for (const match of code.matchAll(DEPENDENCY_CALL)) {
    const open = match.index + match[0].length - 1;
    const close = closePair(code, open, '(', ')');
    const editorOnly = enclosingConditions(code, match.index).some(isEditorCondition);
    for (const { value, offset } of stringsIn(text, code, open, close)) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) continue;
      result.push({
        name: value,
        scope: match[1].toLowerCase(),
        kind: match[2] === 'Dependency' ? 'link' : 'include',
        editorOnly,
        line: lineAt(text, offset),
      });
    }
  }
  return result;
}
