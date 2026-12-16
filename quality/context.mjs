import { fileURLToPath } from 'node:url';
import { codexBuild, codexHooks } from '../scripts/lib/targets/codex.mjs';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const prefix = '.codex-build/';
// Codex output at a6c1ace. Count LF-normalized JS string lengths, with ECC estimates for metadata only.
const baseline = {
  metadataTokens: 2026,
  coreCharacters: 130869,
  repeatedCoreCharacters: 61928,
  footerCharacters: 17604,
  tabSkillCharacters: 40141,
  bugSkillCharacters: 31556,
};
const sum = (items) => items.reduce((total, n) => total + n, 0);

// Fixed input sets keep the two comparisons reproducible. They include the standards
// overview once, so these numbers must not be added to the per-reader totals.
function workflowSizes(skills) {
  const shared = ['build', 'test', 'review', 'unreal-mcp', 'unreal-standards'];
  const measure = (...names) => sum([...shared, ...names].map((name) => skills[name].characters));
  return {
    tabSkillCharacters: measure('new-editor-plugin', 'plan', 'add-editor-tab'),
    bugSkillCharacters: measure('fix-bug'),
  };
}

function inventory(text, self) {
  const distinct = (pattern) => [...new Set([...text.matchAll(pattern)].map((m) => m[1]))].sort();
  return {
    skills: distinct(/(?:skills\/|\$ecu:|`ecu:)([\w-]+)(?=\/SKILL\.md|`|\s|[.,)])/g).filter(
      (name) => name !== self,
    ),
    agents: distinct(/\b(ue_\w+)\b/g),
    guides: distinct(/(?:references\/|`)([\w-]+\.md)`/g).filter(
      (name) => !['README.md', 'SKILL.md', 'ecu-handoff.md'].includes(name),
    ),
    scripts: distinct(/scripts\/([\w-]+\.mjs)/g),
  };
}

// Count a shared file once per independent reader. Conditional sections are outside this estimate.
function pluginReading(documents) {
  const readers = ['skills/new-editor-plugin/SKILL.md', 'agents/ue-planner.md', 'agents/ue-cpp-reviewer.md'];
  const sizes = new Map();
  const perReader = {};
  for (const reader of readers) {
    const line = documents
      .get(reader)
      .split('\n')
      .find((s) => s.includes('**Core reading**'));
    const paths = new Set(
      Array.from(line?.matchAll(/skills\/unreal-standards\/(?:references\/)?[\w-]+\.md/g) ?? [], (m) => m[0]),
    );
    if (!paths.has('skills/unreal-standards/SKILL.md')) throw new Error('Missing core reading in ' + reader);
    for (const path of paths) {
      if (!documents.has(path)) throw new Error('Missing core reference ' + path);
      sizes.set(path, documents.get(path).length);
    }
    perReader[reader] = sum([...paths].map((path) => sizes.get(path)));
  }
  const coreCharacters = sum(Object.values(perReader));
  return { perReader, coreCharacters, repeatedCoreCharacters: coreCharacters - sum([...sizes.values()]) };
}

/** Estimate discovery and unconditional reading without installing a client or opening an editor. */
export function auditContext(files = codexBuild(root)) {
  const documents = new Map(
    files
      .filter((f) => f.path.endsWith('.md'))
      .map((f) => [f.path.slice(prefix.length), f.content.replaceAll('\r', '')]),
  );
  const skills = {};
  const agents = {};
  const guides = {};
  for (const [path, text] of documents) {
    if (path.startsWith('agents/')) agents[path] = inventory(text);
    else if (path.includes('/references/')) guides[path] = text.length;
    else if (path.endsWith('/SKILL.md')) {
      const {
        data: { name, description },
        body,
      } = parseFrontmatter(text);
      const [instructions, footer] = body.split('**Using ECU in Codex:**');
      const metadata = JSON.stringify({ description, harness: 'codex', name, type: 'skill' }) + '\n';
      skills[name] = {
        metadataTokens: Math.ceil(Buffer.byteLength(metadata) / 4),
        characters: text.length,
        footerCharacters: footer === undefined ? 0 : body.length - instructions.length,
        ...inventory(instructions, name),
      };
    }
  }
  const rows = Object.values(skills);
  const { perReader, ...reading } = pluginReading(documents);
  const current = {
    metadataTokens: sum(rows.map((r) => r.metadataTokens)),
    ...reading,
    footerCharacters: sum(rows.map((r) => r.footerCharacters)),
    ...workflowSizes(skills),
  };
  const warnings = [];
  if (current.metadataTokens > 2500) warnings.push('Discovery estimate exceeds 2500 tokens.');
  if (current.tabSkillCharacters > baseline.tabSkillCharacters) warnings.push('Editor tab skill text grew.');
  if (current.bugSkillCharacters > baseline.bugSkillCharacters) warnings.push('Bug fix skill text grew.');
  if (current.coreCharacters > baseline.coreCharacters * 0.75)
    warnings.push('Core reading reduction is below 25%.');
  const hooks = {};
  for (const [event, entries] of Object.entries(codexHooks().hooks)) {
    hooks[event] = entries.flatMap((entry) =>
      entry.hooks.map(({ command }) => command.match(/scripts\/([\w-]+\.mjs)/)[1]),
    );
  }
  return { baseline, current, warnings, perReader, skills, agents, guides, hooks };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { skills, agents, guides, hooks, ...summary } = auditContext();
  const details = process.argv.includes('--details') ? { skills, agents, guides, hooks } : {};
  const index = process.argv.indexOf('--discovery');
  if (index !== -1) {
    const { auditDiscovery } = await import('./discovery.mjs');
    const term = process.argv[index + 1];
    details.discovery = auditDiscovery({ term: term?.startsWith('--') ? '' : term });
  }
  console.log(JSON.stringify({ ...summary, ...details }, null, 2));
}
