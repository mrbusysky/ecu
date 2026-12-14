/** Evidence expected from UE 5.9 AutomationTool BuildPlugin on the local desktop. */
import path from 'node:path';
import { readJsonFile } from './uproject.mjs';
import { MODULE_TYPES } from './names.mjs';
import { inventory } from './plugin-package-files.mjs';

function allowed(module, key, value) {
  const allow = module[key + 'AllowList'];
  const deny = module[key + 'DenyList'];
  return (!allow || (!allow.length && key !== 'Platform') || allow.includes(value)) && !deny?.includes(value);
}

export function applicable(module, target) {
  const { name, configuration, platform } = target;
  const editor = target.kind ? target.kind === 'Editor' : name === 'UnrealEditor';
  if (!allowed(module, 'Platform', platform) || !allowed(module, 'Target', editor ? 'Editor' : 'Game') ||
      !allowed(module, 'GameTarget', name) || !allowed(module, 'TargetConfiguration', configuration)) return false;
  switch (module.Type) {
    case 'Program': return false;
    case 'CookedOnly': return !editor;
    case 'DeveloperTool': return configuration !== 'Shipping';
    case 'Developer':
    case 'Editor':
    case 'EditorNoCommandlet':
    case 'EditorAndProgram':
    case 'UncookedOnly': return editor;
    default: return true;
  }
}

/** Plugin references with empty lists follow different rules from module descriptors. */
export function dependencyApplies(ref, { platform, name, configuration }) {
  if (!ref.Enabled || ref.Optional || ref.PlatformDenyList?.includes(platform)) return false;
  for (const list of [ref.PlatformAllowList, ref.SupportedTargetPlatforms]) {
    if ((ref.HasExplicitPlatforms || list?.length) && !list?.includes(platform)) return false;
  }
  return allowed(ref, 'Target', name === 'UnrealEditor' ? 'Editor' : 'Game') &&
    allowed(ref, 'TargetConfiguration', configuration);
}

export function desktopTargets(platform) {
  return [
    { name: 'UnrealEditor', configuration: 'Development', platform },
    { name: 'UnrealGame', configuration: 'Development', platform },
    { name: 'UnrealGame', configuration: 'Shipping', platform },
  ];
}

export function expectedTargets(plugin, platform) {
  const { Modules = [], SupportedTargetPlatforms, Version, VersionName } = plugin;
  if (!Number.isSafeInteger(Version) || typeof VersionName !== 'string')
    throw new Error('Check plugin Version and VersionName before packaging');
  if (SupportedTargetPlatforms?.length && !SupportedTargetPlatforms.includes(platform))
    throw new Error('Unsupported target platform: ' + platform);
  const names = new Set();
  for (const module of Modules) {
    if (!/^[a-zA-Z_]\w*$/.test(module.Name ?? '') || names.has(module.Name.toLowerCase()))
      throw new Error('Invalid or duplicate module in descriptor');
    names.add(module.Name.toLowerCase());
    if ((!MODULE_TYPES.includes(module.Type) && module.Type !== 'Developer') ||
        module.PlatformArchitectureAllowList || module.PlatformArchitectureDenyList)
      throw new Error('Verify module target eligibility manually: ' + module.Name);
  }
  const targets = desktopTargets(platform);
  for (const target of targets)
    target.modules = Modules.filter(m => applicable(m, target)).map(m => m.Name);
  const required = targets.filter(target => target.modules.length);
  if (!required.length && (Modules.length || !plugin.CanContainContent))
    throw new Error('No eligible module or content target');
  return required;
}

function successfulRuns(log, out) {
  const host = path.join(out, 'HostProject', 'HostProject.uproject').replaceAll('\\', '/');
  const runs = [];
  let current;
  for (const line of log.replaceAll('\\', '/').split(/\r?\n/)) {
    if (line.startsWith('Running:')) {
      const match = /UnrealBuildTool\.dll"?\s+(\w+ \w+ \w+)\s+.*?-Project=(?:"([^"]+)"|(\S+))/.exec(line);
      current = match && (match[2] ?? match[3]) === host ? match[1] : null;
    } else if (line.startsWith('Result:')) {
      if (line.trim() !== 'Result: Succeeded') throw new Error('Failed UBT target: ' + line);
      if (current) runs.push(current);
      current = null;
    }
  }
  return runs;
}

function verifyRun(run, out, targets) {
  if (run.error || run.status !== 0 || run.signal)
    throw new Error('RunUAT failed, exit ' + run.status + ': ' + (run.error?.message || run.signal || run.stderr?.slice(-600) || 'inspect UAT log'));
  const log = run.stdout + '\n' + run.stderr;
  if (!/^BUILD SUCCESSFUL\s*$/m.test(log) || /BUILD FAILED|fatal error|^ERROR:/im.test(log))
    throw new Error('RunUAT failed or incomplete');
  const runs = successfulRuns(log, out);
  const expected = targets.map(t => [t.name, t.platform, t.configuration].join(' '));
  if (runs.length !== expected.length || !expected.every(key => runs.includes(key)))
    throw new Error('Missing or unexpected UBT target evidence. Expected ' + expected.join(', '));
}

function verifyEditor({ root, files }, { platform, modules }) {
  const bin = 'Binaries/' + platform + '/';
  const manifest = bin + 'UnrealEditor.modules';
  if (!files.get(manifest)?.bytes) throw new Error('Missing editor artifact ' + manifest);
  const data = readJsonFile(path.join(root, manifest));
  const ext = { Win64: '.dll', Linux: '.so', Mac: '.dylib' }[platform];
  for (const name of modules) {
    const file = data.Modules?.[name];
    const expected = 'UnrealEditor-' + name + ext;
    if (!data.BuildId || ![expected, 'lib' + expected].includes(file) || !files.get(bin + file)?.bytes)
      throw new Error('Missing editor artifact for ' + name);
  }
}

function verifyManifest({ root, files }, manifest, extension) {
  const { OutputFiles } = readJsonFile(path.join(root, manifest)) ?? {};
  const dir = path.posix.dirname(manifest);
  if (!Array.isArray(OutputFiles) || !OutputFiles.length)
    throw new Error('Missing OutputFiles in game manifest: ' + manifest);
  let hasObject = false;
  for (const output of OutputFiles) {
    // UE writes relative paths with forward slashes. Only look up validated inventory keys.
    if (typeof output !== 'string' || /[:\\]/.test(output) ||
        output.split('/').some(part => !part || part === '.' || part === '..'))
      throw new Error('Invalid game manifest path in ' + manifest);
    const file = dir + '/' + output;
    if (file === manifest || !files.get(file)?.bytes) throw new Error('Missing or invalid game artifact: ' + file);
    if (file.endsWith(extension)) hasObject = true;
  }
  if (!hasObject) throw new Error('No object files in game manifest: ' + manifest);
}

function verifyGame(result, { platform, modules, configuration }) {
  const products = [...result.files.keys()].filter(file => file.startsWith('Intermediate/Build/' + platform + '/'));
  for (const name of modules) {
    const suffix = '/UnrealGame/' + configuration + '/' + name + '/' + name + '.precompiled';
    const manifests = products.filter(file => file.endsWith(suffix));
    if (!manifests.length) throw new Error('Missing game artifact for ' + name + ' ' + configuration);
    for (const manifest of manifests) verifyManifest(result, manifest, platform === 'Win64' ? '.obj' : '.o');
  }
}

function verifyDescriptor(source, packaged, engineVersion) {
  if (packaged.Version !== source.Version || packaged.VersionName !== source.VersionName ||
      packaged.Installed !== true || packaged.EngineVersion !== engineVersion ||
      !!packaged.CanContainContent !== !!source.CanContainContent ||
      (packaged.Modules?.length ?? 0) !== (source.Modules?.length ?? 0))
    throw new Error('Incorrect packaged descriptor version or installation metadata');
  for (const module of source.Modules ?? []) {
    if (!packaged.Modules?.some(m => m.Name === module.Name && m.Type === module.Type))
      throw new Error('Missing packaged module descriptor: ' + module.Name);
  }
  for (const ref of source.Plugins ?? []) {
    if (ref.Enabled && !packaged.Plugins?.some(p => p.Name === ref.Name && p.Enabled && p.Version === ref.Version))
      throw new Error('Missing or changed plugin dependency in packaged descriptor: ' + ref.Name);
  }
}

export function verifyPackage(run, out, plan, primary) {
  verifyRun(run, out, plan.targets);
  const result = inventory(out);
  const file = path.basename(primary.file);
  if (!result.files.has(file)) throw new Error('Missing packaged descriptor: ' + file);
  verifyDescriptor(primary.descriptor, readJsonFile(path.join(out, file)), plan.engineVersion);
  for (const [key, stat] of primary.files) {
    if (/^(Content|Resources|Shaders|Binaries\/ThirdParty|Source)\//i.test(key) && result.files.get(key)?.sha256 !== stat.sha256)
      throw new Error('Missing or changed package resource: ' + key);
  }
  verifyProducts(result, plan.targets);
  return result;
}

export function verifyProducts(result, targets) {
  for (const target of targets) {
    if (target.name === 'UnrealEditor') verifyEditor(result, target);
    else verifyGame(result, target);
  }
}
