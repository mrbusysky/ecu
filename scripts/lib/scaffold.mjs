/** Plans and writes the files of a new Unreal plugin or module. Planning is pure; writing is separate. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateUnrealName, validateModuleType, validateLoadingPhase } from './names.mjs';

const TEMPLATE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../templates');
const PLACEHOLDER = /\{\{(\w+)\}\}/g;
const DEPENDENCY_INDENT = '\t\t\t';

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
  return author && author.trim() ? author.trim() : `${pluginName} authors`;
}

/** The source files of one module, relative to the plugin folder. */
export function planModuleFiles({ pluginName, moduleName, moduleType, author }) {
  validateUnrealName(pluginName);
  validateUnrealName(moduleName);
  validateModuleType(moduleType);
  const deps = EDITOR_TYPES.has(moduleType) ? DEPENDENCIES.editor : DEPENDENCIES.runtime;
  const vars = {
    Author: authorOf(pluginName, author),
    PluginName: pluginName,
    ModuleName: moduleName,
    PublicDependencies: dependencyList(deps.public),
    PrivateDependencies: dependencyList(deps.private),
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

function descriptorFor({ pluginName, moduleName, moduleType, author, friendlyName, category }) {
  return {
    FileVersion: 3,
    Version: 1,
    VersionName: '0.1.0',
    FriendlyName: friendlyName || friendlyNameOf(pluginName),
    Description: '',
    Category: category || 'Editor',
    CreatedBy: authorOf(pluginName, author),
    CreatedByURL: '',
    DocsURL: '',
    MarketplaceURL: '',
    SupportURL: '',
    CanContainContent: false,
    IsBetaVersion: true,
    IsExperimentalVersion: false,
    Installed: false,
    Modules: [{ Name: moduleName, Type: moduleType, LoadingPhase: 'Default' }],
  };
}

/** Every file of a new plugin with one module, relative to the plugin folder. */
export function planPluginFiles(options) {
  const { pluginName } = options;
  validateUnrealName(pluginName);
  const moduleFiles = planModuleFiles(options);
  const descriptor = `${JSON.stringify(descriptorFor(options), null, '\t')}\n`;
  return [{ relPath: `${pluginName}.uplugin`, content: descriptor }, ...moduleFiles];
}

/** A copy of the plugin descriptor with one more module. */
export function addModuleToDescriptor(descriptor, { name, type, loadingPhase }) {
  validateUnrealName(name);
  validateModuleType(type);
  validateLoadingPhase(loadingPhase);
  const modules = Array.isArray(descriptor.Modules) ? descriptor.Modules : [];
  if (modules.some((module) => module.Name === name)) {
    throw new Error(`Module "${name}" is already in this plugin.`);
  }
  return { ...descriptor, Modules: [...modules, { Name: name, Type: type, LoadingPhase: loadingPhase }] };
}

function targetPath(rootDir, relPath) {
  const root = path.resolve(rootDir);
  const target = path.resolve(root, relPath);
  if (target !== root && !target.startsWith(root + path.sep)) {
    throw new Error(`Refusing to write ${relPath}: it is outside ${root}.`);
  }
  return target;
}

/** Writes all files, or none if any path escapes the folder or already exists. */
export function writeNewFiles(rootDir, files) {
  const targets = files.map((file) => ({ ...file, target: targetPath(rootDir, file.relPath) }));
  const existing = targets.find((file) => fs.existsSync(file.target));
  if (existing) throw new Error(`${existing.target} already exists; nothing was written.`);
  for (const file of targets) {
    fs.mkdirSync(path.dirname(file.target), { recursive: true });
    fs.writeFileSync(file.target, file.content, { flag: 'wx' });
  }
  return targets.map((file) => file.target);
}
