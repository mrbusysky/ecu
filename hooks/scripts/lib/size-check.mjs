/**
 * Size checks from the coding standard: files over 800 code lines, functions (and test-spec It
 * blocks) over 50 code lines. "Code lines" leave out blank and comment-only lines. A heuristic C++
 * reader (no preprocessor; #else/#elif branches are skipped), so sizes are approximate. Only code
 * this session touched is checked, and code that was already too big is reported separately.
 */
import path from 'node:path';
import { stripCode, closePair } from '../../../scripts/lib/cpp-text.mjs';

export const LIMITS = Object.freeze({ fileLines: 800, functionLines: 50 });

const GENERATED = /\.(generated\.h|gen\.cpp)$/i;
const SPEC_DEFINE = /(^|::)Define$/;
const SPEC_BLOCK = /\b(?:It|LatentIt|xIt)\s*\(/g;
const NOT_FUNCTIONS = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'sizeof', 'decltype', 'alignof']);
const TRAILING_QUALIFIER = /\s*(?:const|override|final|noexcept(?:\s*\([^)]*\))?|mutable|volatile|&&|&)\s*$/;
const TRAILING_RETURN = /\)((?:\s*(?:const|noexcept|override|final|mutable|&&|&))*)\s*->\s*[^()]*$/;
const FUNCTION_NAME = /((?:[A-Za-z_]\w*::)*(?:operator\s*\S+|~?[A-Za-z_]\w*))$/;

/** Lines that hold code, not blank and not comment-only. */
export function countCodeLines(text) {
  return stripCode(String(text)).split(/\r?\n/).filter((line) => line.trim() !== '').length;
}

/** Blanks #else/#elif branches (keeping offsets), so duplicated braces in #if blocks don't confuse the reader. */
function withoutElseBranches(text) {
  const stack = [];
  return text
    .split('\n')
    .map((line) => {
      const directive = line.trim().match(/^#\s*(if|ifdef|ifndef|elif|else|endif)\b/)?.[1];
      if (directive === 'if' || directive === 'ifdef' || directive === 'ifndef') stack.push(false);
      if ((directive === 'elif' || directive === 'else') && stack.length > 0) stack[stack.length - 1] = true;
      const blank = directive !== undefined || stack.includes(true);
      if (directive === 'endif') stack.pop();
      return blank ? line.replace(/[^\r]/g, ' ') : line;
    })
    .join('\n');
}

function openBraceBefore(text, close) {
  let depth = 0;
  for (let i = close; i >= 0; i -= 1) {
    if (text[i] === '}') depth += 1;
    if (text[i] === '{' && --depth === 0) return i;
  }
  return -1;
}

/** A `Name{...}` brace-init inside a constructor's initializer list: followed by `,` or the body's `{`. */
function isBraceInit(text, close) {
  const open = openBraceBefore(text, close);
  const after = text.slice(close + 1).match(/^\s*(\S)/)?.[1];
  const before = text.slice(0, Math.max(open, 0)).trimEnd().slice(-1);
  return open > 0 && (after === ',' || after === '{') && /[\w>]/.test(before) ? open : -1;
}

/** Start of the statement that ends at `end`: back to ; { or } outside parentheses and brace-inits. */
function headStart(text, end) {
  let depth = 0;
  for (let i = end - 1; i >= 0; i -= 1) {
    const c = text[i];
    if (c === ')') depth += 1;
    else if (c === '(') depth -= 1;
    else if (depth <= 0 && c === '}') {
      const open = isBraceInit(text, i);
      if (open === -1) return i + 1;
      i = open;
    } else if (depth <= 0 && (c === ';' || c === '{')) return i + 1;
  }
  return 0;
}

/** Cuts a constructor's initializer list: "F::F(int A) : X(A), Y{1}" becomes "F::F(int A)". */
function withoutInitializers(head) {
  let depth = 0;
  for (let i = 0; i < head.length; i += 1) {
    if (head[i] === '(') depth += 1;
    if (head[i] === ')' && --depth === 0 && /^\s*(?:const\s*|noexcept\s*)?:(?!:)/.test(head.slice(i + 1))) {
      return head.slice(0, i + 1);
    }
  }
  return head;
}

function openParenFor(text, close) {
  let depth = 0;
  for (let i = close; i >= 0; i -= 1) {
    if (text[i] === ')') depth += 1;
    if (text[i] === '(' && --depth === 0) return i;
  }
  return -1;
}

/** { name, offset } when the text before a brace is a function head, else null. */
function functionHead(text, brace) {
  const start = headStart(text, brace);
  const stripTail = (value) => {
    let result = value.trimEnd().replace(TRAILING_RETURN, ')$1');
    while (TRAILING_QUALIFIER.test(result) && !result.endsWith(')')) result = result.replace(TRAILING_QUALIFIER, '');
    return result;
  };
  // A body follows ")" or a qualifier, or the last `}` of an initializer list (`, Y{1}`). A brace right
  // after a bare name is that brace-init itself, not a body.
  const full = text.slice(start, brace);
  const cut = withoutInitializers(full);
  const tail = stripTail(full);
  if (!tail.endsWith(')') && !(cut !== full && tail.endsWith('}'))) return null;
  const head = stripTail(cut);
  if (!head.endsWith(')')) return null;
  const open = openParenFor(head, head.length - 1);
  if (open <= 0) return null;
  const before = head.slice(0, open).trimEnd();
  if (before.endsWith(']')) return null;
  const name = before.match(FUNCTION_NAME)?.[1];
  if (!name || NOT_FUNCTIONS.has(name)) return null;
  return { name, offset: start + before.length - name.length };
}

/** Maps an offset to its 1-based line with a binary search over line starts. */
function lineFinder(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1);
  return (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (starts[mid] <= offset) low = mid;
      else high = mid - 1;
    }
    return low + 1;
  };
}

function codeLinesBetween(text, open, close) {
  return text.slice(open + 1, close - 1).split('\n').filter((line) => line.trim() !== '').length;
}

function readable(source) {
  return withoutElseBranches(stripCode(String(source)));
}

/** Outermost function bodies: [{ name, line, endLine, codeLines, open, close }]. Lambdas count toward their function. */
export function findFunctions(source, text = readable(source)) {
  const lineOf = lineFinder(text);
  const functions = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== '{') continue;
    const head = functionHead(text, i);
    if (!head) continue;
    const close = closePair(text, i, '{', '}');
    functions.push({ name: head.name, line: lineOf(head.offset), endLine: lineOf(close - 1), codeLines: codeLinesBetween(text, i, close), open: i, close });
    i = close - 1;
  }
  return functions;
}

/** The It/LatentIt blocks inside a spec's Define(), measured like functions. */
function specBlocks(text, fn) {
  const lineOf = lineFinder(text);
  const body = text.slice(fn.open, fn.close);
  const blocks = [];
  for (const match of body.matchAll(SPEC_BLOCK)) {
    const callOpen = fn.open + match.index + match[0].length - 1;
    const callClose = closePair(text, callOpen, '(', ')');
    const braceAt = text.indexOf('{', callOpen);
    if (braceAt === -1 || braceAt > callClose) continue;
    const close = closePair(text, braceAt, '{', '}');
    blocks.push({ name: `It block in ${fn.name}`, line: lineOf(fn.open + match.index), endLine: lineOf(close - 1), codeLines: codeLinesBetween(text, braceAt, close) });
  }
  return blocks;
}

/** Functions, with a spec's Define() replaced by its It blocks; keyed so a later version can be matched. */
function measured(source) {
  const text = readable(source);
  return findFunctions(source, text).flatMap((fn) =>
    SPEC_DEFINE.test(fn.name)
      ? specBlocks(text, fn).map((block, index) => ({ ...block, key: `${fn.name}#${index}` }))
      : [{ ...fn, key: fn.name }],
  );
}

function verdict(now, before) {
  if (before === undefined || before <= LIMITS.functionLines) return { preexisting: false };
  return now > before ? { preexisting: true } : null;
}

function fileIssue(file, text, before) {
  const lines = countCodeLines(text);
  if (lines <= LIMITS.fileLines) return [];
  if (before === undefined) return [{ kind: 'file', file, lines, preexisting: false }];
  const previous = countCodeLines(before);
  if (previous <= LIMITS.fileLines) return [{ kind: 'file', file, lines, preexisting: false }];
  return lines > previous ? [{ kind: 'file', file, lines, preexisting: true }] : [];
}

/**
 * Size problems in one file, limited to code the session's added lines touch. With `before` (the
 * file at the session's first edit), code that was already over a limit is reported only if it
 * grew, marked `preexisting`.
 */
export function sizeIssues({ file, text, before, addedLines }) {
  if (GENERATED.test(path.basename(file))) return [];
  const issues = fileIssue(file, text, before);
  const touched = new Set(addedLines.map((added) => added.line));
  const previous = new Map(before === undefined ? [] : measured(before).map((fn) => [fn.key, fn.codeLines]));
  for (const fn of measured(text)) {
    if (fn.codeLines <= LIMITS.functionLines) continue;
    let touchedHere = false;
    for (let line = fn.line; line <= fn.endLine && !touchedHere; line += 1) touchedHere = touched.has(line);
    const result = touchedHere ? verdict(fn.codeLines, previous.get(fn.key)) : null;
    if (result) issues.push({ kind: 'function', file, name: fn.name, line: fn.line, lines: fn.codeLines, ...result });
  }
  return issues;
}
