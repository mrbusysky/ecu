/** Local header candidates, not a preprocessor or a proof of visibility in a particular build. */
import fs from 'node:fs';
import path from 'node:path';
import { closePair, stripCode, typeHead } from './cpp-text.mjs';
import { describeProject } from './project.mjs';
import { findUProject, uniqueProject } from './uproject.mjs';
import { looksLikeEngineDir, resolveEngineDir } from './engine.mjs';
import { findDescriptors, readFileOrNull } from './module-scan.mjs';

const SKIP = new Set(['private', 'internal', 'thirdparty', 'intermediate', 'binaries', 'node_modules']);
const SKIP_OUTSIDE_HEADERS = new Set(['content', 'config', 'resources', 'saved', 'deriveddatacache', 'documentation', 'shaders']);
const LIMIT = 50;

function children(dir) {
  return fs.readdirSync(dir, { withFileTypes: true });
}

function directories(dir, names) {
  return children(dir).filter(entry => names.includes(entry.name)).map(entry => {
    if (!entry.isDirectory()) throw new Error('Expected a regular directory: ' + path.join(dir, entry.name));
    return path.join(dir, entry.name);
  });
}

function engineRoots(dir) {
  const roots = directories(dir, ['Source', 'Plugins']);
  const warning = roots.includes(path.join(dir, 'Source')) ? null : 'Missing engine Source under ' + dir;
  return { roots, warning };
}

function projectRoots(file) {
  const project = describeProject(path.dirname(file), { uproject: file, harness: 'portable' });
  const roots = directories(project.projectDir, ['Source', 'Plugins']);
  if (!project.engineDir) return { roots, warning: project.problem };
  const engine = engineRoots(path.resolve(project.engineDir, 'Engine'));
  return { roots: roots.concat(engine.roots), warning: project.problem ?? engine.warning };
}

// Explicit plugin/module roots are narrow scopes, even inside a project.
function searchRoots(target) {
  if (target === undefined) {
    if (findUProject(process.cwd())) return projectRoots(uniqueProject());
    if (process.env.UE_ENGINE_DIR) {
      const engine = resolveEngineDir({ env: process.env, platform: process.platform, association: '' });
      if (!engine.engineDir) throw new Error(engine.reason);
      return engineRoots(path.resolve(engine.engineDir, 'Engine'));
    }
  }
  if (target !== undefined && !target.trim()) throw new Error('Expected --path <folder>.');
  const dir = path.resolve(target ?? process.cwd());
  const stat = fs.lstatSync(dir);
  if (stat.isFile() && /\.uproject$/i.test(dir)) return projectRoots(uniqueProject(dir));
  if (!stat.isDirectory()) throw new Error('Expected a directory or .uproject for --path.');
  const files = children(dir).filter(entry => entry.isFile()).map(entry => entry.name);
  if (files.some(file => /\.uproject$/i.test(file))) return projectRoots(uniqueProject(dir));
  if (files.some(file => /\.build\.cs$/i.test(file))) return { roots: [dir] };
  if (files.some(file => /\.uplugin$/i.test(file))) return { roots: directories(dir, ['Source']) };
  if (looksLikeEngineDir(dir)) return engineRoots(path.join(dir, 'Engine'));
  if (path.basename(dir) === 'Engine' && looksLikeEngineDir(path.dirname(dir))) {
    return engineRoots(dir);
  }
  throw new Error('Use --path to select a project, plugin, engine or module folder.');
}

// Stop at each plugin descriptor. Its samples and backup trees are outside the module search.
function* headers(root) {
  if (path.basename(root) !== 'Plugins') {
    yield* walk(root);
    return;
  }
  const { plugins } = findDescriptors(path.dirname(root));
  for (const descriptor of plugins) {
    for (const source of directories(path.dirname(descriptor), ['Source'])) yield* walk(source);
  }
}

// Engine modules need no project descriptor. Keep separate Build.cs owners even for duplicate names.
function* walk(dir, owner = null) {
  const entries = children(dir);
  const builds = owner ? [] : entries.filter(entry => entry.isFile() && /\.build\.cs$/i.test(entry.name));
  const candidates = builds.map(({ name }) => ({
    module: name.slice(0, -'.Build.cs'.length), buildFile: path.join(dir, name),
  }));
  for (const entry of entries) {
    const name = entry.name;
    if (entry.isDirectory() && !name.startsWith('.') && !SKIP.has(name.toLowerCase())) {
      if (!owner && SKIP_OUTSIDE_HEADERS.has(name.toLowerCase())) continue;
      const child = path.join(dir, name);
      if (!builds.length) yield* walk(child, owner);
      else if (name === 'Public' || name === 'Classes') {
        yield* walk(child, { root: child, candidates });
      }
    } else if (owner && entry.isFile() && /\.(?:h|hpp)$/i.test(name) && !/\.generated\.h$/i.test(name)) {
      yield { owner, file: path.join(dir, name) };
    }
  }
}

function declarationHead(code) {
  // Leave the original source untouched for line numbers and default arguments.
  let offset = 0;
  let templateStart;
  let deprecated = null;
  while (offset < code.length) {
    const rest = code.slice(offset);
    const label = /^\s*(?:PRAGMA_\w+\b|(?:public|private|protected)\s*:(?!:)|template\s*<)/.exec(rest);
    if (label) {
      offset += label[0].length;
      if (label[0].endsWith('<')) {
        templateStart ??= offset - label[0].trimStart().length;
        offset = closePair(code, offset - 1, '<', '>');
      }
      continue;
    }
    const macro = /^\s*(UCLASS|USTRUCT|UENUM|UINTERFACE|UFUNCTION|GENERATED_\w+|UE_DEPRECATED(?:_FORGAME)?)\s*\(/.exec(rest);
    if (!macro) break;
    const end = closePair(code, offset + macro[0].length - 1, '(', ')');
    if (macro[1].startsWith('UE_DEPRECATED')) deprecated = [offset + macro[0].indexOf(macro[1]), end];
    offset = end;
  }
  offset += code.slice(offset).search(/\S|$/);
  return { offset, signatureStart: templateStart ?? offset, deprecated };
}

function typeAnnotation(head, signature) {
  const index = head.search(/\bUE_DEPRECATED(?:_FORGAME)?\s*\(/);
  return index < 0 ? '' : signature.slice(index);
}

function deprecation(source) {
  const match = /\bUE_DEPRECATED(?:_FORGAME)?\s*\(\s*(all|\d+(?:\.\d+)*)\s*,\s*"((?:[^"\\]|\\.)*)"/s.exec(source);
  return match ? { version: match[1], message: match[2] } : null;
}

function identify(head, body) {
  const alias = /^using\s+([A-Za-z_]\w*)\s*(?:UE_DEPRECATED(?:_FORGAME)?\s*\([^)]*\)\s*)?=/.exec(head);
  if (alias) return { name: alias[1], kind: 'alias' };
  if (body) {
    const namespace = /^(?:inline\s+)?namespace\s+([\w:]+)\s*$/.exec(head);
    if (namespace) return { scope: namespace[1] };
    const type = /^(class|struct|enum)\b/.exec(head);
    if (type) {
      const keyword = type[1] === 'enum' ? 'enum(?:\\s+(?:class|struct))?' : type[1];
      const info = typeHead(head, keyword);
      if (info && /^\s*(?:final\b\s*)?(?:$|:|<)/.test(head.slice(info.end))) {
        return { name: info.name, scope: type[1] === 'enum' ? null : info.name, kind: type[1] };
      }
    }
  }
  const prefix = head.split('(', 1)[0].trimEnd();
  if (!head.includes('(') || /[=;{}]|^(?:return|using|typedef|static_assert)\b/.test(prefix)) return null;
  const fn = /[\s*&]([A-Za-z_]\w*(?:::\w+)*)$/.exec(prefix);
  if (!fn || /^(?:U[A-Z]+|DECLARE_\w+)$/.test(fn[1])) return null;
  // The qualified implementation has a separate declaration in its owner.
  if (body && fn[1].includes('::')) return null;
  const names = fn[1].split('::');
  if (names.at(-1) === names.at(-2)) return null; // Out-of-line constructor.
  return { name: fn[1], kind: 'function' };
}

function* declarations(source, accepts) {
  const code = stripCode(source).replace(/^[ \t]*#(?:[^\n]*\\\r?\n)*[^\n]*/gm, line => line.replace(/[^\n]/g, ' '));
  const scopes = [];
  const tokens = /[;{}(]/g;
  let start = 0;
  let token;
  while ((token = tokens.exec(code))) {
    const pos = token.index;
    if (token[0] === '(') {
      tokens.lastIndex = closePair(code, pos, '(', ')');
      continue;
    }
    if (token[0] === '}') {
      scopes.pop();
      start = pos + 1;
      continue;
    }
    const body = token[0] === '{';
    const segment = code.slice(start, pos);
    const { offset, signatureStart, deprecated } = declarationHead(segment);
    const head = segment.slice(offset);
    const found = identify(head, body);
    if (found?.name && found.name !== scopes.at(-1)) {
      const symbol = [...scopes, found.name].join('::');
      if (accepts(symbol)) {
        const from = start + signatureStart;
        const signature = source.slice(from, body ? pos : pos + 1).trimEnd();
        const annotation = deprecated ? source.slice(start + deprecated[0], start + deprecated[1])
          : typeAnnotation(segment.slice(signatureStart), signature);
        yield { symbol, kind: found.kind, line: source.slice(0, from).split('\n').length,
          signature, deprecated: deprecation(annotation) };
      }
    }
    // Ignore function bodies, enum values and initializer expressions, including all calls inside them.
    if (found?.scope) scopes.push(found.scope);
    else if (body) tokens.lastIndex = closePair(code, pos, '{', '}');
    start = tokens.lastIndex;
  }
}

export function lookupApi(name, { exact, target }) {
  const { roots, warning } = searchRoots(target);
  const matches = [];
  const warnings = warning ? [warning] : [];
  const leaf = name.split('::').at(-1);
  const needle = exact ? leaf : leaf.toLowerCase();
  const fragment = name.toLowerCase();
  const accepts = exact
    ? symbol => symbol === name || symbol.endsWith('::' + name)
    : symbol => (name.includes('::') ? symbol : symbol.split('::').at(-1)).toLowerCase().includes(fragment);
  let filesScanned = 0;
  for (const root of roots) {
    for (const { owner, file } of headers(root)) {
      const source = readFileOrNull(file);
      if (source === null) {
        warnings.push('Unreadable header: ' + file);
        continue;
      }
      filesScanned += 1;
      if (exact ? !source.includes(needle) : !source.toLowerCase().includes(needle)) continue;
      for (const hit of declarations(source, accepts)) {
        const include = path.relative(owner.root, file).split(path.sep).join('/');
        for (const candidate of owner.candidates) {
          if (matches.length === LIMIT) return { status: 'truncated', roots, filesScanned, matches, warnings };
          matches.push({ ...hit, ...candidate, include, file });
        }
      }
    }
  }
  if (!filesScanned && !warnings.length) warnings.push('No public module headers found in the selected scope.');
  const status = warnings.length ? 'incomplete' : ['not-found', 'unique'][matches.length] ?? 'ambiguous';
  return { status, roots, filesScanned, matches, warnings };
}
