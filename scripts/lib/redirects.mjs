/**
 * Builds CoreRedirect lines for renaming or moving reflected C++ types and members. Without one,
 * assets and Blueprints saved with the old name stop loading it.
 */
const IDENTIFIER = /^[A-Za-z_]\w*$/;
const SECTIONS = {
  class: 'ClassRedirects',
  interface: 'ClassRedirects',
  struct: 'StructRedirects',
  enum: 'EnumRedirects',
  'enum-value': 'EnumRedirects',
  property: 'PropertyRedirects',
  function: 'FunctionRedirects',
};
const OWNED_KINDS = new Set(['property', 'function', 'enum-value']);
const PROJECT_FILE = 'Config/DefaultEngine.ini (in the project that loads the assets)';

/** Unreal stores classes without U/A, interfaces without U/I and structs without F; enums keep E. */
function storedName(kind, name) {
  if (kind === 'class') return name.replace(/^[UA](?=[A-Z])/, '');
  if (kind === 'interface') return name.replace(/^[UI](?=[A-Z])/, '');
  if (kind === 'struct') return name.replace(/^F(?=[A-Z])/, '');
  return name;
}

function ownerName(owner) {
  return owner.replace(/^[UAFI](?=[A-Z])/, '');
}

function check(value, what) {
  if (typeof value !== 'string' || !IDENTIFIER.test(value)) {
    throw new Error(`Invalid ${what} "${value}": use a C++ identifier.`);
  }
  return value;
}

function validate({ kind, module, newModule, oldName, newName, owner, plugin }) {
  if (!Object.hasOwn(SECTIONS, kind)) throw new Error(`Unknown kind "${kind}". Use one of: ${Object.keys(SECTIONS).join(', ')}.`);
  if (!module) throw new Error('Missing module: the module that declared the old name.');
  check(module, 'module name');
  if (newModule) check(newModule, 'module name');
  if (plugin) check(plugin, 'plugin name');
  check(oldName, 'old name');
  check(newName, 'new name');
  const moved = newModule && newModule !== module;
  if (OWNED_KINDS.has(kind)) {
    check(owner, 'owner (the class, struct or enum that declares it)');
    if (moved) throw new Error('A member or enum value redirect cannot specify a different module. Plan the owner move separately.');
  }
  if (!moved && storedName(kind, oldName) === storedName(kind, newName)) {
    throw new Error('The reflected names and modules are the same. No redirect is needed.');
  }
}

function lineFor({ kind, module, newModule, oldName, newName, owner }) {
  const section = SECTIONS[kind];
  if (kind === 'enum-value') {
    return `+${section}=(OldName="/Script/${module}.${owner}",ValueChanges=(("${owner}::${oldName}","${owner}::${newName}")))`;
  }
  if (OWNED_KINDS.has(kind)) {
    return `+${section}=(OldName="/Script/${module}.${ownerName(owner)}.${oldName}",NewName="${newName}")`;
  }
  return `+${section}=(OldName="/Script/${module}.${storedName(kind, oldName)}",NewName="/Script/${newModule || module}.${storedName(kind, newName)}")`;
}

/** { section, line, file, pluginFile? } for one CoreRedirect. */
export function coreRedirect(options) {
  validate(options);
  const result = { section: '[CoreRedirects]', line: lineFor(options), file: PROJECT_FILE };
  if (options.kind === 'enum-value') {
    result.note = 'Written for an enum class or namespaced enum (values stored as Enum::Value). An old unscoped enum may store values without the prefix; check the editor log after loading an asset that uses it.';
  }
  if (options.plugin) {
    result.pluginFile = `Plugins/${options.plugin}/Config/Default${options.plugin}.ini (ships with the plugin, so every project that uses it gets the redirect; check the editor log that it is applied)`;
  }
  return result;
}
