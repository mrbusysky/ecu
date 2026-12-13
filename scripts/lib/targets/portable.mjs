// Build once per snapshot. Each client receives only self-contained, namespaced skill folders.
import { runtimeFiles, sourceSkills, sourceAgents, skillFiles, convertAgent } from './common.mjs';
import { skillPathFor } from './text.mjs';

export function portableFiles(root) {
  const ctx = { skills: sourceSkills(root), agents: sourceAgents(root) };
  const files = skillFiles(root, 'portable', ctx);
  const base = skillPathFor('portable', 'unreal-standards') + '/';
  for (const { path, from } of runtimeFiles(root)) {
    if (path.startsWith('scripts/') || path.startsWith('templates/') || path === 'LICENSE')
      files.push({ path: base + path, from });
  }
  for (const name of ctx.agents) {
    const { body } = convertAgent(root, name, 'portable', ctx, { pathNote: false });
    files.push({ path: base + 'agents/' + name + '.md', content: body });
  }
  return files;
}
