/** Plans and writes the files of a new Unreal plugin or module. Planning is pure; writing is separate. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateUnrealName, validateModuleType, validateLoadingPhase } from './names.mjs';
export { writeNewFiles } from './scaffold-write.mjs';

const TEMPLATE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../templates');
const PLACEHOLDER = /\{\{(\w+)\}\}/g;
const DEPENDENCY_INDENT = '\t\t\t';

/** Fail closed on misspelled preview flags and missing option values. */
export function validateScaffoldArgs(args, options, flags = []) {
  for (const [key, value] of Object.entries(args)) {
    if (flags.includes(key) ? value !== true : !options.includes(key) || typeof value !== 'string' || !value.trim()) {
      throw new Error('Unknown or invalid option --' + key);
    }
  }
}

/** Editor modules may use editor APIs; every other host type gets the runtime set. */
const EDITOR_TYPES = new Set(['Editor', 'EditorNoCommandlet', 'EditorAndProgram']);
const DEPENDENCIES = {
  editor: { public: ['Core'], private: ['CoreUObject', 'Engine', 'Slate', 'SlateCore', 'UnrealEd', 'ToolMenus'] },
  runtime: { public: ['Core'], private: ['CoreUObject', 'Engine'] },
};

/** Replaces every {{Key}}; throws if a key has no value, so no placeholder ships. */
export function renderTemplate(text, vars) {
  return text.replace(PLACEHOLDER, (_, key) => {
    if (!(key in vars)) throw new Error(`Template value "${key}" is missing.`);
    return vars[key];
  });
}

function readTemplate(name) {
  return fs.readFileSync(path.join(TEMPLATE_DIR, name), 'utf8');
}

function dependencyList(names) {
  return names.map((name) => `${DEPENDENCY_INDENT}"${name}"`).join(',\n');
}

function friendlyNameOf(name) {
  return name.replace(/([a-z])([A-Z])/g, '$1 $2');
}

function authorOf(pluginName, author) {
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(author)) throw new Error('Author must fit on one line.');
  return author && author.trim() ? author.trim() : `${pluginName} authors`;
}

/** The source files of one module, relative to the plugin folder. */
export function planModuleFiles({ pluginName, moduleName, moduleType, author, runtimeDependency }) {
  validateUnrealName(pluginName);
  validateUnrealName(moduleName);
  validateModuleType(moduleType);
  const deps = EDITOR_TYPES.has(moduleType) ? DEPENDENCIES.editor : DEPENDENCIES.runtime;
  const vars = {
    Author: authorOf(pluginName, author),
    PluginName: pluginName,
    ModuleName: moduleName,
    PublicDependencies: dependencyList(deps.public),
    PrivateDependencies: dependencyList(runtimeDependency
      ? [...deps.private, validateUnrealName(runtimeDependency)] : deps.private),
  };
  const base = `Source/${moduleName}`;
  const plan = [
    [`${base}/${moduleName}.Build.cs`, 'Module.Build.cs.tmpl'],
    [`${base}/Private/${moduleName}Module.h`, 'Module.h.tmpl'],
    [`${base}/Private/${moduleName}Module.cpp`, 'Module.cpp.tmpl'],
    [`${base}/Private/${moduleName}Log.h`, 'Log.h.tmpl'],
    [`${base}/Private/Tests/${moduleName}ModuleTest.cpp`, 'ModuleTest.cpp.tmpl'],
  ];
  return plan.map(([relPath, template]) => ({ relPath, content: renderTemplate(readTemplate(template), vars) }));
}

function descriptorFor({ pluginName, moduleType, author, friendlyName, category, content }) {
  return {
    FileVersion: 3,
    Version: 1,
    VersionName: '0.1.0',
    FriendlyName: friendlyName || friendlyNameOf(pluginName),
    Description: '',
    Category: category || (EDITOR_TYPES.has(moduleType) || moduleType === 'Mixed' ? 'Editor' : 'Runtime'),
    CreatedBy: authorOf(pluginName, author),
    CreatedByURL: '',
    DocsURL: '',
    MarketplaceURL: '',
    SupportURL: '',
    CanContainContent: content === true,
    IsBetaVersion: true,
    IsExperimentalVersion: false,
    Installed: false,
    Modules: [],
  };
}

/** Mixed is a layout choice. Unreal receives two ordinary module descriptors. */
export function planPluginFiles(options) {
  const { pluginName, author, moduleType = 'Editor', phase = 'Default', runtimeModule, runtimePhase } = options;
  validateUnrealName(pluginName);
  const mixed = moduleType === 'Mixed';
  if (!mixed && (runtimeModule || runtimePhase)) throw new Error('Runtime overrides require --type Mixed.');
  const primaryType = mixed ? 'Editor' : moduleType;
  const moduleName = options.moduleName || pluginName + (EDITOR_TYPES.has(primaryType) ? 'Editor' : 'Runtime');
  const runtime = mixed ? runtimeModule || pluginName + 'Runtime' : undefined;
  if (runtime?.toLowerCase() === moduleName.toLowerCase()) throw new Error('Duplicate module name.');
  let descriptor = descriptorFor({ ...options, moduleType });
  const files = [];
  function append(name, type, loadingPhase, runtimeDependency) {
    descriptor = addModuleToDescriptor(descriptor, { name, type, loadingPhase });
    files.push(...planModuleFiles({ pluginName, author, moduleName: name, moduleType: type, runtimeDependency }));
  }
  if (mixed) append(runtime, 'Runtime', runtimePhase || 'Default');
  append(moduleName, primaryType, phase, runtime);
  return [{ relPath: `${pluginName}.uplugin`, content: `${JSON.stringify(descriptor, null, '\t')}\n` }, ...files];
}

/** A copy of the plugin descriptor with one more module. */
export function addModuleToDescriptor(descriptor, { name, type, loadingPhase }) {
  validateUnrealName(name);
  validateModuleType(type);
  validateLoadingPhase(loadingPhase);
  const { Modules: modules = [] } = descriptor;
  if (!Array.isArray(modules) || modules.some((entry) => typeof entry?.Name !== 'string' || !entry.Name)) {
    throw new Error('Invalid Modules in plugin descriptor.');
  }
  if (descriptor.NoCode) throw new Error('Plugin descriptor explicitly prohibits code.');
  const names = new Set(modules.map((entry) => entry.Name.toLowerCase()));
  if (names.size !== modules.length) throw new Error('Duplicate names in plugin descriptor.');
  if (names.has(name.toLowerCase())) {
    throw new Error(`Module "${name}" is already in this plugin.`);
  }
  return { ...descriptor, Modules: [...modules, { Name: name, Type: type, LoadingPhase: loadingPhase }] };
}

export function scaffoldPreview(pluginName, descriptor, files) {
  const rules = files.filter((file) => file.relPath.endsWith('.Build.cs'));
  return {
    dryRun: true,
    files: files.map((file) => file.relPath),
    descriptor,
    buildRules: Object.fromEntries(rules.map((file) => [file.relPath, file.content])),
    tests: rules.map((file) => `${pluginName}.${file.relPath.split('/')[1]}.Module.IsLoaded`),
  };
}
