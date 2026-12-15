import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coreRedirect } from '../scripts/lib/redirects.mjs';

test('class redirects drop the U or A prefix, as Unreal stores class names', () => {
  const result = coreRedirect({ kind: 'class', module: 'MyToolEditor', oldName: 'UMyOldThing', newName: 'UMyNewThing' });
  assert.equal(result.line, '+ClassRedirects=(OldName="/Script/MyToolEditor.MyOldThing",NewName="/Script/MyToolEditor.MyNewThing")');
  assert.equal(result.section, '[CoreRedirects]');
  assert.match(result.file, /Config\/DefaultEngine\.ini/);
  const actor = coreRedirect({ kind: 'class', module: 'Game', oldName: 'AOldPawn', newName: 'ANewPawn' });
  assert.match(actor.line, /Game\.OldPawn".*Game\.NewPawn"/);
});

test('a class can move to another module', () => {
  const result = coreRedirect({ kind: 'class', module: 'MyTool', newModule: 'MyToolCore', oldName: 'UThing', newName: 'UThing' });
  assert.equal(result.line, '+ClassRedirects=(OldName="/Script/MyTool.Thing",NewName="/Script/MyToolCore.Thing")');
});

test('member and enum value redirects never silently discard a module move', () => {
  for (const [kind, owner] of [['property', 'FRow'], ['function', 'USettings'], ['enum-value', 'EState']]) {
    const args = { kind, owner, module: 'Source', oldName: 'Before', newName: 'After' };
    assert.throws(() => coreRedirect({ ...args, newModule: 'Destination' }), /owner/i);
    assert.throws(() => coreRedirect({ ...args, newName: 'Before', newModule: 'Destination' }), /owner/i);
    assert.equal(coreRedirect({ ...args, newModule: 'Source' }).line, coreRedirect(args).line);
  }
});

test('redirect checks compare reflected names and require a supported kind', () => {
  for (const [kind, oldName, newName] of [
    ['class', 'URecord', 'ARecord'], ['struct', 'FRecord', 'Record'], ['interface', 'IRecord', 'URecord'],
  ]) {
    assert.throws(() => coreRedirect({ kind, module: 'M', oldName, newName }), /same/);
    assert.match(coreRedirect({ kind, module: 'M', newModule: 'N', oldName, newName }).line, /N\.Record/);
  }
  for (const kind of ['constructor', '__proto__', 'toString']) {
    assert.throws(() => coreRedirect({ kind, module: 'M', oldName: 'A', newName: 'B' }), /kind/);
  }
});

test('struct redirects drop F; enum redirects keep E', () => {
  assert.equal(
    coreRedirect({ kind: 'struct', module: 'M', oldName: 'FOldRow', newName: 'FNewRow' }).line,
    '+StructRedirects=(OldName="/Script/M.OldRow",NewName="/Script/M.NewRow")',
  );
  assert.equal(
    coreRedirect({ kind: 'enum', module: 'M', oldName: 'EOldMode', newName: 'ENewMode' }).line,
    '+EnumRedirects=(OldName="/Script/M.EOldMode",NewName="/Script/M.ENewMode")',
  );
});

test('property and function redirects name the owning class', () => {
  assert.equal(
    coreRedirect({ kind: 'property', module: 'M', owner: 'UMySettings', oldName: 'bOld', newName: 'bNew' }).line,
    '+PropertyRedirects=(OldName="/Script/M.MySettings.bOld",NewName="bNew")',
  );
  assert.equal(
    coreRedirect({ kind: 'function', module: 'M', owner: 'UMyLibrary', oldName: 'OldFn', newName: 'NewFn' }).line,
    '+FunctionRedirects=(OldName="/Script/M.MyLibrary.OldFn",NewName="NewFn")',
  );
  assert.equal(
    coreRedirect({ kind: 'property', module: 'M', owner: 'FMyRow', oldName: 'A', newName: 'B' }).line,
    '+PropertyRedirects=(OldName="/Script/M.MyRow.A",NewName="B")',
  );
});

test('explains bad input', () => {
  assert.throws(() => coreRedirect({ kind: 'widget', module: 'M', oldName: 'A', newName: 'B' }), /kind/);
  assert.throws(() => coreRedirect({ kind: 'property', module: 'M', oldName: 'A', newName: 'B' }), /owner/);
  assert.throws(() => coreRedirect({ kind: 'class', module: 'M', oldName: 'Bad Name', newName: 'UB' }), /name/i);
  assert.throws(() => coreRedirect({ kind: 'class', module: '', oldName: 'UA', newName: 'UB' }), /module/);
  assert.throws(() => coreRedirect({ kind: 'class', module: 'M', oldName: 'UA', newName: 'UA' }), /same/);
});

test('interfaces are stored without their U or I prefix, as classes and as owners', () => {
  assert.equal(
    coreRedirect({ kind: 'interface', module: 'M', oldName: 'IOldSource', newName: 'INewSource' }).line,
    '+ClassRedirects=(OldName="/Script/M.OldSource",NewName="/Script/M.NewSource")',
  );
  assert.equal(
    coreRedirect({ kind: 'interface', module: 'M', oldName: 'UOldSource', newName: 'UNewSource' }).line,
    '+ClassRedirects=(OldName="/Script/M.OldSource",NewName="/Script/M.NewSource")',
  );
  assert.equal(
    coreRedirect({ kind: 'function', module: 'M', owner: 'IMySource', oldName: 'A', newName: 'B' }).line,
    '+FunctionRedirects=(OldName="/Script/M.MySource.A",NewName="B")',
  );
});

test('enum value renames use ValueChanges', () => {
  assert.equal(
    coreRedirect({ kind: 'enum-value', module: 'M', owner: 'EMyMode', oldName: 'Old', newName: 'New' }).line,
    '+EnumRedirects=(OldName="/Script/M.EMyMode",ValueChanges=(("EMyMode::Old","EMyMode::New")))',
  );
});

test('names both places a redirect can live', () => {
  const result = coreRedirect({ kind: 'class', module: 'M', oldName: 'UA', newName: 'UB', plugin: 'MyTool' });
  assert.match(result.file, /Config\/DefaultEngine\.ini/);
  assert.match(result.pluginFile, /Plugins\/MyTool\/Config\/DefaultMyTool\.ini/);
});

test('enum value redirects warn about old unscoped enums', () => {
  assert.match(coreRedirect({ kind: 'enum-value', module: 'M', owner: 'EMyMode', oldName: 'Old', newName: 'New' }).note, /unscoped/);
});
