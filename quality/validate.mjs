import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { antigravityFiles } from '../scripts/lib/targets/antigravity.mjs';
import { portableFiles } from '../scripts/lib/targets/portable.mjs';
import { codexBuild } from '../scripts/lib/targets/codex.mjs';
import { checkoutFiles, isCheckoutFile } from '../scripts/lib/targets/checkout.mjs';
import { sourceSkills } from '../scripts/lib/targets/common.mjs';
import { commandFor, parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');

// Reject hidden directional controls and machine-specific profile paths. Preserve multilingual text.
export function problems(text) {
  const issues = [];
  if (
    // eslint-disable-next-line no-control-regex -- control characters are the validation target here.
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufffd]/u.test(
      text,
    )
  )
    issues.push('hidden control or invalid UTF-8');
  const normalized = text.replace(/\\+/g, '/');
  if (
    /(?:[a-z]:\/users|\/home|\/users)\/(?!(?:me|shared|public)(?:\/|['"\s`]|$))[\p{L}\p{N}_.-]+/iu.test(normalized)
  )
    issues.push('personal home directory');
  return issues;
}

export function registryErrors(expected, actual) {
  const seen = new Set();
  const errors = [];
  for (const key of actual) {
    if (seen.has(key)) errors.push('duplicate ' + key);
    if (!expected.includes(key)) errors.push('unexpected ' + key);
    seen.add(key);
  }
  for (const key of expected) if (!seen.has(key)) errors.push('missing ' + key);
  return errors;
}

const skipped = [
  '.git',
  '.tools',
  '.codex-build',
  'coverage',
  'dist',
  'node_modules',
  'ECU-handoff.md',
  'ECU-scope.md',
];
const checked =
  /(?:\.(?:mjs|js|ts|md|json|ya?ml|toml|sh|ps1|tmpl)|CODEOWNERS|LICENSE|\.gitattributes|\.gitignore)$/;
const isSkipped = (rel) => skipped.some((name) => rel === name || rel.startsWith(name + '/'));

// Tracked and new files only, so local notes that Git ignores never fail the checks.
function gitFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out
      .split('\0')
      .filter(Boolean)
      .sort()
      .filter((rel) => fs.statSync(path.join(root, rel), { throwIfNoEntry: false })?.isFile());
  } catch {
    return null;
  }
}

function* walk(dir) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (isSkipped(rel)) continue;
    if (entry.isDirectory()) yield* walk(rel);
    else if (entry.isFile()) yield rel;
  }
}

// Outside a Git checkout, such as an extracted archive, walk the folder instead.
export function* inventory() {
  for (const rel of gitFiles() ?? walk('')) if (!isSkipped(rel) && checked.test(rel)) yield rel;
}

export function skillErrors(name, text, generated = false) {
  const { data, body } = parseFrontmatter(text);
  const errors = [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) errors.push('invalid skill folder ' + name);
  if ((generated || data.name !== undefined) && data.name !== name) errors.push('skill name mismatch ' + name);
  if (typeof data.description !== 'string' || !data.description.trim() || !body.trim())
    errors.push('empty skill or description ' + name);
  return errors;
}

function checkSkills(generated) {
  const errors = [];
  for (const name of sourceSkills(root)) errors.push(...skillErrors(name, read('skills/' + name + '/SKILL.md')));
  for (const { name, content } of generated) errors.push(...skillErrors(name, content, true));
  return errors;
}

function checkCommands(antigravity, codexSkills) {
  const common = sourceSkills(root).filter(
    (n) => !['unreal-mcp', 'unreal-standards', 'install-rules'].includes(n),
  );
  const docs = [...read('README.md').matchAll(/^\| `(\/ecu:[\w-]+)/gm)].map((m) => m[1]);
  const codex = codexSkills.map((f) => f.name).filter((n) => !['unreal-mcp', 'unreal-standards'].includes(n));
  const agy = antigravity
    .map((f) => f.name)
    .filter((n) => n && !['ecu-unreal-mcp', 'ecu-unreal-standards'].includes(n));
  return [
    ...registryErrors(
      [...common, 'install-rules'].map((n) => '/ecu:' + n),
      docs,
    ),
    ...registryErrors(
      [...common, 'install-agents'].map((n) => commandFor('codex', n)),
      codex.map((n) => '$ecu:' + n),
    ),
    ...registryErrors(
      common.map((n) => commandFor('antigravity', n)),
      agy.map((n) => '/' + n),
    ),
  ];
}

function checkHooks() {
  const { hooks } = JSON.parse(read('hooks/hooks.json'));
  const files = fs.readdirSync(path.join(root, 'hooks/scripts')).filter((n) => n.endsWith('.mjs'));
  const mapped = [];
  for (const [event, groups] of Object.entries(hooks)) {
    const seen = new Set();
    for (const group of groups) {
      const actions = group.hooks;
      for (const action of actions) {
        if (
          action.type !== 'command' ||
          action.command !== 'node' ||
          !Number.isInteger(action.timeout) ||
          action.timeout <= 0
        )
          throw new Error('Unexpected hook command or timeout');
        const rel = action.args[0];
        const prefix = '${CLAUDE_PLUGIN_ROOT}/hooks/scripts/';
        if (!rel.startsWith(prefix)) throw new Error('Hook outside the plugin scripts directory');
        const key = JSON.stringify([group.matcher, action.args]);
        if (seen.has(key)) throw new Error('Duplicate hook in ' + event + ' ' + rel);
        seen.add(key);
        mapped.push(rel.slice(prefix.length));
      }
    }
  }
  return registryErrors(files, [...new Set(mapped)]);
}

function skillInventory(files) {
  return files
    .filter((f) => /(?:^|\/)skills\/[^/]+\/SKILL\.md$/.test(f.path))
    .map((f) => ({ name: f.path.split('/').at(-2), content: f.content }));
}

export function validateRepository() {
  const codex = skillInventory(codexBuild(root));
  const antigravity = skillInventory(antigravityFiles(root));
  const portable = skillInventory(portableFiles(root));
  const errors = [
    ...checkSkills([...codex, ...antigravity, ...portable]),
    ...registryErrors(
      antigravity.map((s) => s.name),
      portable.map((s) => s.name),
    ),
    ...checkCommands(antigravity, codex),
    ...checkHooks(),
  ];
  const checkout = new Map(checkoutFiles().map((file) => [file.path, file.content]));
  for (const name of inventory()) {
    const text = read(name);
    if (checkout.has(name)) {
      if (text !== checkout.get(name)) errors.push('Run pnpm run build:targets to refresh ' + name);
      checkout.delete(name);
    } else if (isCheckoutFile(name, text)) errors.push('Stale generated checkout file ' + name);
    for (const item of problems(text)) errors.push(name + ' contains ' + item);
    if (name.endsWith('.json')) JSON.parse(text);
    if (/\.(mjs|ts)$/.test(name) && text.trimEnd().split('\n').length > 800)
      errors.push(name + ' exceeds 800 lines');
  }
  for (const name of checkout.keys()) errors.push('Missing checkout file ' + name);
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = validateRepository();
  if (errors.length) throw new Error(errors.join('\n'));
  process.stdout.write('Text, command inventories and hook mappings passed.\n');
}
