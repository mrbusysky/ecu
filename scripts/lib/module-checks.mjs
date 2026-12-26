/**
 * Checks how a project's or plugin's modules depend on each other: Runtime modules depending on
 * Editor modules, cycles between modules or plugins, plugin dependencies missing from a .uplugin,
 * plugins depending on game modules, and modules missing a Build.cs or a descriptor entry.
 */
import { scanModules } from './module-scan.mjs';

/** Module types that load in a game build (shipping, or development for DeveloperTool). */
const GAME_TYPES = new Set([
  'Runtime', 'RuntimeNoCommandlet', 'RuntimeAndProgram', 'CookedOnly',
  'ClientOnly', 'ClientOnlyNoCommandlet', 'ServerOnly', 'DeveloperTool',
]);
const EDITOR_TYPES = new Set(['Editor', 'EditorNoCommandlet', 'EditorAndProgram', 'UncookedOnly']);

/** Well-known engine modules that exist only in editor builds. Not a full list. */
export const ENGINE_EDITOR_MODULES = new Set([
  'UnrealEd', 'EditorFramework', 'EditorSubsystem', 'EditorStyle', 'LevelEditor', 'PropertyEditor',
  'ContentBrowser', 'AssetDefinition', 'Kismet', 'KismetCompiler', 'BlueprintGraph', 'GraphEditor',
  'MainFrame', 'Blutility', 'EditorWidgets', 'UMGEditor', 'DetailCustomizations', 'MaterialEditor',
  'EditorScriptingUtilities', 'GeometryScriptingEditor', 'ModelingComponentsEditorOnly',
]);

const SEVERITY_ORDER = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

function problem(severity, kind, modules, message, where = {}) {
  return { severity, kind, modules, message, ...where, key: `${kind}:${modules.join('>')}` };
}

function isEditorModule(name, modules) {
  const target = modules.get(name);
  return target ? EDITOR_TYPES.has(target.type) : ENGINE_EDITOR_MODULES.has(name);
}

function editorProblems(modules) {
  const found = [];
  for (const module of modules.values()) {
    if (!GAME_TYPES.has(module.type)) continue;
    const seen = new Set();
    for (const dep of module.deps) {
      if (dep.editorOnly || seen.has(dep.name) || !isEditorModule(dep.name, modules)) continue;
      seen.add(dep.name);
      found.push(problem('CRITICAL', 'runtime-depends-on-editor', [module.name, dep.name],
        `${module.name} (${module.type}) depends on the editor module ${dep.name}, so the game will fail to package. Move the code that needs it into an Editor module, or put the dependency inside \`if (Target.bBuildEditor)\` and the code inside \`#if WITH_EDITOR\`.`,
        { file: module.buildFile, line: dep.line }));
    }
  }
  return found;
}

/** Groups of nodes that reach each other (Tarjan), each with more than one node. */
function cycles(nodes, edgesOf) {
  const index = new Map();
  const low = new Map();
  const stack = [];
  const onStack = new Set();
  const groups = [];
  const visit = (node) => {
    index.set(node, index.size);
    low.set(node, index.get(node));
    stack.push(node);
    onStack.add(node);
    for (const next of edgesOf(node)) {
      if (!index.has(next)) visit(next);
      if (onStack.has(next)) low.set(node, Math.min(low.get(node), low.get(next)));
    }
    if (low.get(node) !== index.get(node)) return;
    const group = [];
    let member;
    do {
      member = stack.pop();
      onStack.delete(member);
      group.push(member);
    } while (member !== node);
    if (group.length > 1) groups.push(group);
  };
  for (const node of nodes) if (!index.has(node)) visit(node);
  return groups;
}

/** One loop through a cycle group, as a list that starts and ends with the same node. */
function loopThrough(group, edgesOf) {
  const members = new Set(group);
  const start = [...group].sort()[0];
  const parent = new Map([[start, null]]);
  const queue = [start];
  while (queue.length > 0) {
    const node = queue.shift();
    for (const next of edgesOf(node)) {
      if (next === start) {
        const loop = [start];
        for (let at = node; at !== start; at = parent.get(at)) loop.splice(1, 0, at);
        return [...loop, start];
      }
      if (members.has(next) && !parent.has(next)) {
        parent.set(next, node);
        queue.push(next);
      }
    }
  }
  return [...group, group[0]];
}

function cycleProblems(nodes, edgesOf, kind, label) {
  return cycles(nodes, edgesOf).map((group) => {
    const loop = loopThrough(group, edgesOf);
    return problem('HIGH', kind, [...group].sort(),
      `These ${label} depend on each other in a circle: ${loop.join(' → ')}. Neither side can be built, tested or reused alone. Move what they share into a lower ${label === 'modules' ? 'module' : 'plugin'} that both depend on, or turn one direction into a delegate or interface.`);
  });
}

function localEdges(modules) {
  const edges = new Map();
  for (const module of modules.values()) {
    edges.set(module.name, [...new Set(module.deps.map((d) => d.name).filter((n) => n !== module.name && modules.has(n)))]);
  }
  return edges;
}

function pluginEdges(modules, edges) {
  const result = new Map();
  for (const module of modules.values()) {
    if (module.ownerKind !== 'plugin') continue;
    const targets = edges.get(module.name)
      .map((name) => modules.get(name))
      .filter((t) => t.ownerKind === 'plugin' && t.owner !== module.owner)
      .map((t) => t.owner);
    result.set(module.owner, [...new Set([...(result.get(module.owner) ?? []), ...targets])]);
  }
  return result;
}

function crossOwnerProblems(modules, owners, edges) {
  const found = [];
  const byName = new Map(owners.map((owner) => [owner.name, owner]));
  for (const module of modules.values()) {
    if (module.ownerKind !== 'plugin') continue;
    for (const target of edges.get(module.name).map((name) => modules.get(name))) {
      if (target.owner === module.owner) continue;
      if (target.ownerKind === 'project') {
        found.push(problem('HIGH', 'plugin-depends-on-game', [module.name, target.name],
          `${module.name} (plugin ${module.owner}) depends on the game module ${target.name}. Plugins can't depend on the project. Move the shared code into a plugin, or invert the dependency.`,
          { file: module.buildFile }));
      } else if (!byName.get(module.owner).pluginDeps.has(target.owner)) {
        found.push(problem('HIGH', 'plugin-not-listed', [module.name, target.name],
          `${module.name} uses ${target.name} from plugin ${target.owner}, but ${module.owner}.uplugin doesn't list ${target.owner} in "Plugins".`,
          { file: byName.get(module.owner).file }));
      }
    }
  }
  return found;
}

function descriptorProblems({ modules, unlisted, unreadable }) {
  return [
    ...unreadable.map((u) => problem('HIGH', 'bad-descriptor', [u.owner], u.problem, { file: u.file })),
    ...[...modules.values()].filter((m) => !m.buildFile).map((m) => problem('HIGH', 'missing-build-file', [m.name],
      `${m.name} is listed in ${m.owner}'s descriptor, but there is no Source/**/${m.name}.Build.cs.`)),
    ...unlisted.map((u) => problem('MEDIUM', 'module-not-listed', [u.name],
      `${u.name}.Build.cs exists, but ${u.owner}'s descriptor doesn't list the module, so it never loads.`, { file: u.buildFile })),
  ];
}

function summary(modules, edges) {
  return [...modules.values()].map((m) => ({
    name: m.name,
    type: m.type,
    owner: m.owner,
    buildFile: m.buildFile,
    dependsOn: edges.get(m.name),
    engineDependencies: [...new Set(m.deps.map((d) => d.name).filter((n) => !modules.has(n)))],
  }));
}

/** Check explicit Build.cs link declarations using the same scan as the impact graph. */
function directLinks(modules, { provider, required }) {
  const missing = [];
  const editorOnly = [];
  for (const name of required) {
    const links = modules.get(name)?.deps.filter((d) => d.name === provider && d.kind === 'link');
    if (!links?.length) missing.push(name);
    else if (links.every((d) => d.editorOnly)) editorOnly.push(name);
  }
  return { required, missing, editorOnly };
}

/** { modules, problems } for a project or plugin folder; problems are sorted most severe first. */
export function checkModules(root, options = {}) {
  const scan = scanModules(root, options);
  const edges = localEdges(scan.modules);
  const plugins = pluginEdges(scan.modules, edges);
  const problems = [
    ...editorProblems(scan.modules),
    ...cycleProblems([...edges.keys()], (n) => edges.get(n) ?? [], 'module-cycle', 'modules'),
    ...cycleProblems([...plugins.keys()], (n) => plugins.get(n) ?? [], 'plugin-cycle', 'plugins'),
    ...crossOwnerProblems(scan.modules, scan.owners, edges),
    ...descriptorProblems(scan),
  ].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
  const result = { modules: summary(scan.modules, edges), problems };
  if (options.direct) result.direct = directLinks(scan.modules, options.direct);
  return result;
}
