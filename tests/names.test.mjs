import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateUnrealName,
  validateModuleType,
  validateLoadingPhase,
} from '../scripts/lib/names.mjs';

test('accepts PascalCase Unreal names', () => {
  assert.equal(validateUnrealName('MyTool'), 'MyTool');
  assert.equal(validateUnrealName('Tool2D'), 'Tool2D');
});

test('rejects names Unreal cannot use as plugin or module names', () => {
  for (const bad of ['', 'A', 'myTool', 'My Tool', '1Tool', 'My-Tool', 'My_Tool', 'X'.repeat(64)]) {
    assert.throws(() => validateUnrealName(bad), /name/i, `expected "${bad}" to be rejected`);
  }
});

test('rejects non-string names', () => {
  assert.throws(() => validateUnrealName(undefined), /name/i);
});

test('accepts the module host types Unreal knows', () => {
  for (const type of ['Runtime', 'Editor', 'UncookedOnly', 'EditorNoCommandlet', 'DeveloperTool']) {
    assert.equal(validateModuleType(type), type);
  }
});

test('rejects unknown module types and lists the valid ones', () => {
  assert.throws(() => validateModuleType('editor'), /Editor, /);
});

test('accepts known loading phases and rejects others', () => {
  assert.equal(validateLoadingPhase('Default'), 'Default');
  assert.equal(validateLoadingPhase('PostEngineInit'), 'PostEngineInit');
  assert.throws(() => validateLoadingPhase('Later'), /loading phase/i);
});

test('rejects names that clash with engine modules', () => {
  for (const clash of ['Core', 'Engine', 'Slate', 'UnrealEd', 'ToolMenus']) {
    assert.throws(() => validateUnrealName(clash), /engine module/i, clash);
  }
});

test('rejects the deprecated Developer module type', () => {
  assert.throws(() => validateModuleType('Developer'), /module type/i);
});
