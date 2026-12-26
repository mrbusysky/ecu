import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validationResult } from '../scripts/lib/content-validation.mjs';

const assets = ['/Game/Control.Control', '/Game/Subject.Subject'];
const good = [
  'LogContentValidation: Display: Starting to validate 2 assets (0 associated objects such as actors)',
  ...assets.map((name) => `[2026.12.14-07.10.31:205][  0]AssetCheck: /Script/PV.ProbeAsset'${name}' contains valid data.`),
  'LogCore: Engine exit requested (reason: Commandlet DataValidationCommandlet_0 finished execution (result 0))',
  'LogInit: Display: Success - 0 error(s), 0 warning(s)',
].join('\n');
const summary = 'LogContentValidation: Files Checked: 2, Passed: 2, Failed: 0, Skipped: 0, Unable to validate: 0';

test('validation needs a fresh complete count matching the expected population', () => {
  assert.equal(validationResult(good, 0, assets).verdict, 'passed');
  assert.equal(validationResult(good + '\n' + summary, 0, assets).verdict, 'passed');
  assert.equal(validationResult(good.replace('result 0', 'result 2'), 0, assets).verdict, 'failed');
  for (const log of ['', good + '\n' + good, good.replace('2 assets', '3 assets'),
    good.replace(assets[0], assets[1]), good.replace('contains valid data.', 'has no data validation.'),
    good.replace('Subject', 'Wrong'), good.replace('Success', 'Missing'), summary,
    good + '\n' + summary.replace('Skipped: 0', 'Skipped: 1')]) {
    assert.equal(validationResult(log, 0, assets).verdict, 'incomplete');
  }
  assert.equal(validationResult(good, 0, []).verdict, 'incomplete');
  assert.equal(validationResult(good, 1, assets).verdict, 'failed');
  const warned = good.replace('contains valid data.', 'contains valid data, but has warnings.').replace('0 warning', '1 warning');
  assert.equal(validationResult(warned, 0, assets).warnings, 1);
});

test('invalid data survives exit zero and partial coverage', () => {
  const log = summary.replace('Passed: 2, Failed: 0', 'Passed: 1, Failed: 1').replace('Skipped: 0', 'Skipped: 3');
  const result = validationResult(log, 0, assets);
  assert.equal(result.verdict, 'failed');
  assert.deepEqual(result.counts, { checked: 2, passed: 1, failed: 1, skipped: 3, unable: 0 });
  const failed = validationResult(good.replace('contains valid', 'contains invalid'), 0, assets);
  assert.equal(failed.verdict, 'failed');
  assert.deepEqual(failed.invalid, [assets[0]]);
  assert.equal(validationResult('', 0, assets).counts, null);
});

test('a completed commandlet can still report one broken table alongside valid assets', () => {
  const broken = '/Game/Negative/DT_Broken.DT_Broken';
  const mixed = good.replace('2 assets', '3 assets').replace('LogCore: Engine exit', [
    'AssetCheck: Error: [AssetLog] DT_Broken.uasset: MISSING_TARGET',
    `AssetCheck: /Script/BranchLab.BranchTable'${broken}' contains invalid data.`,
    'LogCore: Engine exit',
  ].join('\n')).replace('Success - 0 error', 'Failure - 1 error');
  const result = validationResult(mixed, 1, [...assets, broken]);
  assert.equal(result.verdict, 'failed');
  assert.deepEqual(result.invalid, [broken]);
  assert.deepEqual(result.counts, { checked: 3, passed: 2, failed: 1, skipped: null, unable: 0 });
  assert.deepEqual(validationResult(mixed, 1, assets).unexpected, [broken]);
  const extra = validationResult(good, 0, [...assets, broken]);
  assert.equal(extra.verdict, 'incomplete');
  assert.deepEqual(extra.missing, [broken]);
});

const readSkill = file => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const content = readSkill('unreal-standards/references/build-and-test.md').split('## Content validation')[1].split('\n## ')[0];

test('content link review stops before discovery and keeps native rules editor-only', () => {
  const entry = readSkill('validate-content/SKILL.md').split('1. Reuse the current engine')[0];
  const route = entry.split('\n\n').find(p => p.includes('StateTree'));
  assert.ok(route?.includes('DataTable') && route.includes('references/build-and-test.md'));
  assert.match(route, /supplied.*stop before.*discovery/i);
  assert.match(content, /Editor module.*DataValidation.*UEditorValidatorBase/i);
  for (const hook of ['CanValidateAsset_Implementation', 'ValidateLoadedAsset_Implementation']) {
    assert.ok(content.includes(hook));
  }
  assert.match(content, /const FAssetData&.*UObject\*.*FDataValidationContext&/);
  assert.match(content, /AssetFails.*Invalid/);
});

test('content link review distinguishes a partial handle, a wrong table and a missing typed row', () => {
  assert.match(content, /FDataTableRowHandle/);
  assert.match(content, /IsNull\(\).*both.*empty/i);
  assert.match(content, /optional.*partial/i);
  assert.match(content, /table identity.*GetRowStruct.*FindRow</i);
});

test('content link review avoids compiling a pending StateTree or trusting another tree’s index', () => {
  assert.match(content, /IsReadyToRun\(\).*compil/i);
  assert.match(content, /pending.*unverified/i);
  assert.match(content, /owning tree.*GetStateHandleFromId.*GetStateFromHandle/i);
});
