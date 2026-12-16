import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { snapshot } from '../cli/files.mjs';
import { clients, isBundle, nativeTargets, portable, targets } from '../cli/targets.mjs';
import { sourceSkills } from '../scripts/lib/targets/common.mjs';
import { CODEX_DIR, parseFrontmatter, skillDirFor, skillRefFor } from '../scripts/lib/targets/text.mjs';
import { registryErrors, skillErrors } from './validate.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

const folderFor = (format, id) => (format === 'claude' ? id : skillDirFor(format, id));
const decode = (encoded) => Buffer.from(encoded, 'base64').toString('utf8');

function sourceCatalog() {
  const skills = sourceSkills(root).map((id) => {
    const text = fs.readFileSync(path.join(root, 'skills', id, 'SKILL.md'), 'utf8');
    const { data, body } = parseFrontmatter(text);
    const guides = [...body.matchAll(/`\$\{ECU_ROOT\}\/skills\/([\w-]+)\/(references\/[\w-]+\.md)`/g)];
    return { id, description: data.description, manual: data['disable-model-invocation'] === true, guides };
  });
  // Codex generates its own setup entry. Claude's setup entry lives in the source tree.
  skills.push({ id: 'install-agents', manual: true, guides: [] });
  return skills.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const guideRoots = {
  claude: '${CLAUDE_PLUGIN_ROOT}/skills/',
  codex: '<ecu>/' + CODEX_DIR + '/skills/',
  antigravity: '<ecu>/skills/',
  portable: '<skills>/',
};

function checkEntry(files, key, format, source) {
  const text = decode(files[key]);
  const errors = skillErrors(folderFor(format, source.id), text, format !== 'claude');
  if (errors.length) throw new Error(key + ' ' + errors.join(', '));
  const { data, body } = parseFrontmatter(text);
  const guard = source.manual && format === 'portable' ? 'Run only on explicit request. ' : '';
  if (source.description !== undefined && data.description !== guard + source.description)
    throw new Error('Description differs in ' + key);
  const flag = source.manual && format !== 'codex' ? true : undefined;
  if (data['disable-model-invocation'] !== flag || !body.trimStart().startsWith(guard))
    throw new Error('Invocation guard differs in ' + key);
  return { body, description: data.description };
}

function checkGuides(files, prefix, format, key, body, guides) {
  const expected = guides.map(([, skill, guide]) => {
    const rel = folderFor(format, skill) + '/' + guide;
    if (!files[prefix + rel]) throw new Error('Missing ' + prefix + rel);
    return guideRoots[format] + rel;
  });
  // A correct link elsewhere in the same entry must not mask a misrouted occurrence.
  const actual = Array.from(body.matchAll(/`([^`\s]+\/references\/[^`\s]+)`/g), (match) => match[1]);
  if (!isDeepStrictEqual(actual.sort(), expected.sort())) throw new Error('Incorrect guide links in ' + key);
}

function entries(files, prefix, format, sources, expected) {
  const rows = [];
  for (const source of sources) {
    const { id, manual } = source;
    if (id === 'install-rules' && format !== 'claude') continue;
    if (id === 'install-agents' && format !== 'codex') continue;
    const folder = folderFor(format, id);
    const file = folder + '/SKILL.md';
    const key = prefix + file;
    expected.push(key);
    if (!files[key]) throw new Error('Missing ' + key);
    const { description, body } = checkEntry(files, key, format, source);
    if (manual && (format === 'codex' || format === 'portable')) {
      const policy = prefix + folder + '/agents/openai.yaml';
      expected.push(policy);
      if (!files[policy] || decode(files[policy]) !== 'policy:\n  allow_implicit_invocation: false\n')
        throw new Error('Missing or invalid explicit invocation policy ' + policy);
    }
    checkGuides(files, prefix, format, key, body, source.guides);
    const name = format === 'claude' ? 'ecu:' + id : skillRefFor(format, id);
    rows.push({ name, file, description, manual });
  }
  return rows;
}

function checkPaths(files, expected) {
  const actual = Object.keys(files).filter((key) => /\/(SKILL\.md|agents\/openai\.yaml)$/i.test(key));
  const errors = registryErrors(expected, actual);
  if (errors.length) throw new Error(errors.join(', '));
}

function pluginRoot(files, id) {
  const base = id === 'antigravity' ? 'agy/' : 'current/';
  const key = base + (id === 'antigravity' ? '' : clients[id].plugin + '/') + 'plugin.json';
  const folder = id === 'codex' ? CODEX_DIR + '/skills' : 'skills';
  if (!files[key]) throw new Error('Missing ' + key);
  const { name, skills = './skills/' } = JSON.parse(decode(files[key]));
  if (name !== 'ecu' || typeof skills !== 'string' || skills.replace(/\/$/, '') !== './' + folder)
    throw new Error('Incorrect skill root in ' + key);
  return base + folder + '/';
}

function views(rows, term) {
  const matches = (value) => value.toLowerCase().includes(term);
  const eligible = rows.filter((row) => !row.manual);
  return {
    eligible: eligible.length,
    manualOnly: rows.filter((row) => row.manual).map((row) => row.name),
    namesOnly: eligible.filter((row) => matches(row.name)).map((row) => row.name),
    withDescriptions: eligible
      .filter((row) => matches(row.name) || matches(row.description))
      .map(({ name, file, description }) => ({ name, file, description })),
  };
}

/** Static views of generated skill metadata. No client installation or model calls. */
export function auditDiscovery({
  term = '',
  standard = snapshot(root, [...targets, 'unreal']).files,
  native = snapshot(root, nativeTargets, nativeTargets).files,
} = {}) {
  const sources = sourceCatalog();
  const catalogs = {};
  const paths = new Map([
    [standard, []],
    [native, []],
  ]);
  function add(format, id, prefix, files) {
    const rows = entries(files, prefix, format, sources, paths.get(files));
    catalogs[format] ??= { roots: {}, ...views(rows, term.toLowerCase()) };
    catalogs[format].roots[id] = prefix;
  }
  for (const id of targets.filter((id) => clients[id].plugin)) add(id, id, pluginRoot(standard, id), standard);
  for (const id of portable) add('portable', id, id + '/skills/', standard);
  add('portable', 'unreal', 'Skills/ECU/', standard);
  for (const id of nativeTargets) {
    add('portable', id + ':native', id + (isBundle(id) ? '/bundle/' : '/skills/'), native);
  }
  for (const [files, expected] of paths) checkPaths(files, expected);
  return { basis: 'Generated metadata only', term, catalogs };
}
