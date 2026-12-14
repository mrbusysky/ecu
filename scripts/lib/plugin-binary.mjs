/** Convert only a verified, disposable UAT package. Never edit a developer's plugin. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { stripCode } from './cpp-text.mjs';
import { checked, copyVerified, inventory, packageHash } from './plugin-package-files.mjs';
import { verifyProducts } from './plugin-package-verify.mjs';

const implementation = /\.(c|cc|cpp|cxx|c\+\+|m|mm|ixx|cppm|cu|asm|s|ispc)$/i;
const header = /\.(h|hh|hpp|hxx|inl|inc|ipp|tpp)$/i;

function consumerRules(file, name) {
  const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(file));
  const code = stripCode(text);
  const pattern = /\bpublic\s+(\w+)\s*\(\s*ReadOnlyTargetRules\s+(\w+)\s*\)\s*:\s*base\s*\(\s*\2\s*\)\s*\{/g;
  const constructors = [...code.matchAll(pattern)].filter(match => match[1] === name);
  if (constructors.length !== 1 || /^\s*#(if|elif|else|endif)\b/m.test(code) || /\bbUsePrecompiled\b/.test(code))
    throw new Error('Cannot safely set bUsePrecompiled in module rules: ' + name);
  const start = constructors[0].index + constructors[0][0].length;
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  return text.slice(0, start) + newline + '\t\tbUsePrecompiled = true;' + newline + text.slice(start);
}

function classify(key, names) {
  if (/\.pdb$/i.test(key)) return 'omit';
  const generated = /^Intermediate\/Build\/.+\/Unreal(?:Editor|Game)\/Inc\/(\w+)\/UHT\/[^/]+\.gen\.cpp$/.exec(key);
  if (generated && names.has(generated[1])) return 'omit';
  if (/^Source\//i.test(key)) {
    const [, module, folder] = key.split('/');
    if (names.has(module) && /^(Private|Tests)$/i.test(folder)) {
      if (implementation.test(key) || header.test(key)) return 'omit';
      throw new Error('Unsupported private resource: ' + key);
    }
    if (header.test(key)) {
      if (/^(Public|Classes)$/i.test(folder) || module === 'ThirdParty') return 'header';
      throw new Error('Unsupported source header layout: ' + key);
    }
    if (!/(\.Build\.cs|\.(lib|a|dll|dylib|so(\.\d+)*|txt|md))$/i.test(key))
      throw new Error('Unsupported source file: ' + key);
  }
  if (implementation.test(key) || (/\.cs$/i.test(key) && !/\.Build\.cs$/i.test(key)))
    throw new Error('Unexpected source file: ' + key);
  return 'keep';
}

function checkHeaders(primary, headers, omitted, targets) {
  const generated = new Set();
  const privateNames = new Set([...omitted].map(key => path.posix.basename(key).toLowerCase()));
  for (const key of headers) {
    const text = fs.readFileSync(path.join(primary.root, key), 'utf8');
    for (const match of text.matchAll(/^\s*#\s*include\s*[<"]([^">]+)[">]/gm)) {
      const name = path.win32.basename(match[1]);
      if (privateNames.has(name.toLowerCase())) throw new Error('Public header may require private file: ' + key);
      if (!name.endsWith('.generated.h')) continue;
      const module = key.split('/')[1];
      for (const target of targets) {
        if (target.modules.includes(module))
          generated.add(target.name + '/Inc/' + module + '/UHT/' + name);
      }
    }
  }
  return generated;
}

export function binaryLayout(primary, targets) {
  const names = new Set(targets.flatMap(target => target.modules));
  if (!names.size || names.size !== primary.descriptor.Modules.length)
    throw new Error('Binary-only packaging needs verified products for every module on this host');
  const rules = new Map();
  const omitted = new Set();
  const headers = [];
  for (const name of names) {
    const key = 'Source/' + name + '/' + name + '.Build.cs';
    if (!primary.files.has(key)) throw new Error('Unsupported module rules layout: ' + key);
    rules.set(key, consumerRules(path.join(primary.root, key), name));
  }
  for (const key of primary.files.keys()) {
    const action = classify(key, names);
    if (action === 'omit') omitted.add(key);
    if (action === 'header') headers.push(key);
  }
  const generated = checkHeaders(primary, headers, omitted, targets);
  const editor = targets.find(t => t.name === 'UnrealEditor' && t.platform === 'Win64');
  const imports = (editor?.modules ?? []).map(name =>
    'Intermediate/Build/Win64/' + process.arch + '/UnrealEditor/Development/' + name + '/UnrealEditor-' + name + '.lib');
  return { names, rules, generated, imports };
}

function checkConfig(primary, result) {
  for (const [key, stat] of primary.files) {
    if (/^Config\//i.test(key) && !/^Config\/FilterPlugin[^/]*\.ini$/i.test(key) &&
        result.files.get(key)?.sha256 !== stat.sha256)
      throw new Error('Missing or changed plugin configuration. Check FilterPlugin.ini: ' + key);
  }
}

export function exportBinary(result, primary, targets, layout) {
  checkConfig(primary, result);
  const prefix = 'Intermediate/Build/' + targets[0].platform + '/';
  const headers = [...result.files.keys()].filter(key => key.startsWith(prefix) && key.endsWith('.generated.h'));
  for (const suffix of layout.generated) {
    if (!headers.some(key => key.endsWith('/' + suffix) && result.files.get(key).bytes))
      throw new Error('Missing public generated header: ' + suffix);
  }
  for (const key of layout.imports) {
    if (!result.files.get(key)?.bytes) throw new Error('Missing editor import library: ' + key);
  }
  const files = new Map();
  for (const [key, stat] of result.files) {
    if (classify(key, layout.names) !== 'omit') files.set(key, stat);
  }
  const root = path.join(path.dirname(result.root), 'binary');
  copyVerified({ root: result.root, files, hash: packageHash(files) }, root);
  for (const [key, text] of layout.rules) {
    fs.writeFileSync(checked(path.join(root, key)), text);
    files.set(key, { sha256: createHash('sha256').update(text).digest('hex') });
  }
  const binary = inventory(root);
  if (binary.hash !== packageHash(files)) throw new Error('Binary package changed during conversion');
  verifyProducts(binary, targets);
  return binary;
}
