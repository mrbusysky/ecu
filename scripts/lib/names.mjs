/** Names, module host types and loading phases that Unreal accepts. */

const UNREAL_NAME = /^[A-Z][A-Za-z0-9]{1,62}$/;

/** Engine module names a plugin or module must not reuse (UBT would find two modules with one name). */
const ENGINE_MODULE_NAMES = new Set([
  'Core', 'CoreUObject', 'Engine', 'Slate', 'SlateCore', 'UnrealEd', 'ToolMenus', 'InputCore',
  'Projects', 'Json', 'JsonUtilities', 'HTTP', 'UMG', 'Kismet', 'EditorFramework', 'PropertyEditor',
  'AssetTools', 'AssetRegistry', 'ContentBrowser', 'LevelEditor', 'DeveloperSettings', 'EditorSubsystem',
]);

/** Module host types from EHostType (ModuleDescriptor.h), minus the deprecated `Developer`. */
export const MODULE_TYPES = Object.freeze([
  'Runtime',
  'RuntimeNoCommandlet',
  'RuntimeAndProgram',
  'CookedOnly',
  'UncookedOnly',
  'DeveloperTool',
  'Editor',
  'EditorNoCommandlet',
  'EditorAndProgram',
  'Program',
  'ServerOnly',
  'ClientOnly',
  'ClientOnlyNoCommandlet',
]);

/** Loading phases from ELoadingPhase (ModuleDescriptor.h). */
export const LOADING_PHASES = Object.freeze([
  'EarliestPossible',
  'PostConfigInit',
  'PostSplashScreen',
  'PreEarlyLoadingScreen',
  'PreLoadingScreen',
  'PreDefault',
  'Default',
  'PostDefault',
  'PostEngineInit',
  'None',
]);

/**
 * A plugin or module name: starts with a capital letter, letters and digits only, 2–63 chars.
 * Stricter than Unreal requires, so the name is also a valid C++ identifier and class suffix.
 */
export function validateUnrealName(name) {
  if (typeof name !== 'string' || !UNREAL_NAME.test(name)) {
    throw new Error(
      `Invalid name "${name}". Use PascalCase letters and digits, 2–63 characters, starting with a capital (e.g. MyTool).`,
    );
  }
  if (ENGINE_MODULE_NAMES.has(name)) {
    throw new Error(`"${name}" is already an engine module name. Pick a name that starts with your plugin's name.`);
  }
  return name;
}

export function validateModuleType(type) {
  if (!MODULE_TYPES.includes(type)) {
    throw new Error(`Unknown module type "${type}". Use one of: ${MODULE_TYPES.join(', ')}.`);
  }
  return type;
}

export function validateLoadingPhase(phase) {
  if (!LOADING_PHASES.includes(phase)) {
    throw new Error(`Unknown loading phase "${phase}". Use one of: ${LOADING_PHASES.join(', ')}.`);
  }
  return phase;
}
