/**
 * Lists Unreal reflected symbols (UCLASS, USTRUCT, UENUM, UINTERFACE, UFUNCTION, UPROPERTY, dynamic
 * delegates, enum values) in C++ source, and why each may be used outside C++: saved in assets,
 * Blueprints, config, console, RPCs, Details panel buttons. A heuristic parser for headers in
 * Epic's style; it does not run the preprocessor, so treat a missing symbol as "unknown", not "unused".
 */
import { stripCode, closePair, splitTopLevel, scopesOf, typeNameAfter } from './cpp-text.mjs';

const MACRO = /\b(UCLASS|USTRUCT|UENUM|UINTERFACE|UFUNCTION|UPROPERTY)\s*\(|\bDECLARE_DYNAMIC_\w*DELEGATE\w*\s*\(/g;
const TYPE_KEYWORD = { UCLASS: 'class', UINTERFACE: 'class', USTRUCT: 'struct' };
const TYPE_KIND = { UCLASS: 'class', UINTERFACE: 'interface', USTRUCT: 'struct', UENUM: 'enum' };
const BLUEPRINT = /(?<!Not)\bBlueprint\w*/;
const CONFIG = /\b(?:Global)?Config\b/i;
const TRANSIENT = /\bTransient\b/;
const EXEC = /\bExec\b/;
const RPC = /\b(?:Server|Client|NetMulticast)\b/;
const CALL_IN_EDITOR = /\bCallInEditor\b/;

function lastIdentifier(segment) {
  const names = segment.replace(/:\s*\d+\s*$/, '').match(/[A-Za-z_]\w*/g);
  return names ? names[names.length - 1] : null;
}

function memberName(macro, rest) {
  if (macro === 'UFUNCTION') return lastIdentifier(rest.slice(0, rest.indexOf('(')));
  const end = rest.search(/[;={[]/);
  return lastIdentifier(end === -1 ? rest : rest.slice(0, end));
}

function functionReasons(args) {
  const reasons = [];
  if (BLUEPRINT.test(args)) reasons.push('Blueprint');
  if (EXEC.test(args)) reasons.push('console command');
  if (RPC.test(args)) reasons.push('network RPC');
  if (CALL_IN_EDITOR.test(args)) reasons.push('Details panel button');
  return reasons.length > 0 ? reasons : ['delegate binding by name'];
}

function reasonsFor(kind, args) {
  if (kind === 'function') return functionReasons(args);
  const reasons = [];
  if (!(kind === 'property' && TRANSIENT.test(args))) reasons.push('saved in assets');
  if (BLUEPRINT.test(args)) reasons.push('Blueprint');
  if (CONFIG.test(args)) reasons.push('config');
  return reasons;
}

function enumDeclaration(text, from) {
  const rest = text.slice(from);
  const named = rest.match(/^\s*(?:enum\s+(?:class\s+|struct\s+)?|namespace\s+)(\w+)/);
  if (!named) return null;
  const open = text.indexOf('{', from);
  if (open === -1) return { name: named[1], values: [] };
  let body = text.slice(open + 1, closePair(text, open, '{', '}') - 1);
  const inner = body.match(/\benum\s+\w*[^{]*\{/);
  if (rest.trimStart().startsWith('namespace') && inner) {
    const start = body.indexOf(inner[0]) + inner[0].length - 1;
    body = body.slice(start + 1, closePair(body, start, '{', '}') - 1);
  }
  const values = splitTopLevel(body, { angles: false })
    .map((item) => item.replace(/\bUMETA\s*\([^)]*\)/g, '').replace(/=.*$/s, '').trim())
    .filter((item) => /^[A-Za-z_]\w*$/.test(item));
  return { name: named[1], values };
}

function delegateSymbol(text, match, line) {
  const open = match.index + match[0].length - 1;
  const args = splitTopLevel(text.slice(open + 1, closePair(text, open, '(', ')') - 1)).map((a) => a.trim());
  const name = /RetVal/.test(match[0]) ? args[1] : args[0];
  return name ? [{ kind: 'delegate', name, line, owner: null, usedOutsideCpp: ['Blueprint', 'delegate binding by name'] }] : [];
}

function typeSymbols(text, macro, args, argsEnd, line) {
  const kind = TYPE_KIND[macro];
  if (kind !== 'enum') {
    const name = typeNameAfter(text.slice(argsEnd), TYPE_KEYWORD[macro]);
    return name ? [{ kind, name, line, owner: null, usedOutsideCpp: reasonsFor(kind, args) }] : [];
  }
  const declaration = enumDeclaration(text, argsEnd);
  if (!declaration) return [];
  const values = declaration.values.map((name) => ({
    kind: 'enum value', name, line, owner: declaration.name, usedOutsideCpp: ['saved in assets'],
  }));
  return [{ kind, name: declaration.name, line, owner: null, usedOutsideCpp: reasonsFor(kind, args) }, ...values];
}

function describe(text, match, scopes) {
  const line = text.slice(0, match.index).split('\n').length;
  if (!match[1]) return delegateSymbol(text, match, line);
  const macro = match[1];
  const open = match.index + match[0].length - 1;
  const argsEnd = closePair(text, open, '(', ')');
  const args = text.slice(open + 1, argsEnd - 1);
  if (TYPE_KIND[macro]) return typeSymbols(text, macro, args, argsEnd, line);
  const kind = macro === 'UFUNCTION' ? 'function' : 'property';
  const name = memberName(macro, text.slice(argsEnd));
  if (!name) return [];
  const owner = scopes.filter((s) => match.index > s.start && match.index < s.end).pop()?.name ?? null;
  return [{ kind, name, line, owner, usedOutsideCpp: reasonsFor(kind, args) }];
}

/** Every reflected symbol in `source`, in file order. */
export function listReflectedSymbols(source) {
  const text = stripCode(source);
  const scopes = scopesOf(text);
  return [...text.matchAll(MACRO)].flatMap((match) => describe(text, match, scopes));
}
