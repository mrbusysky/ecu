import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const guide = fs.readFileSync(
  new URL('../skills/unreal-standards/references/editor-extensions.md', import.meta.url), 'utf8',
).split('## Plugin agent skills')[1]?.split('\n## ')[0] ?? '';

test('Plugin skills derive Markdown keys from enabled plugin folders and preserve other roots', () => {
  assert.match(guide, /enabled plugin.*Skills\/.*\/SKILL\.md/i);
  assert.match(guide, /\/Skills\/[^/]+\/\S+.*(?:folder|directory).*name/i);
  for (const root of ['/Skills/Project/', '/Skills/Engine/', '/Skills/PCG/', '/Skills/Platforms/Wasm/']) {
    assert.ok(guide.includes(root), root);
  }
});

test('Plugin skills require client evidence for selection even after successful retrieval', () => {
  assert.match(guide, /returned key.*Skill file:.*source.*retrieval only/i);
  assert.match(guide, /client trace.*selected.*key.*(?:request|task)/i);
  assert.match(guide, /without.*trace.*selection.*unverified/i);
});

test('Plugin skills verify the distributed files before assuming the client filtered them', () => {
  assert.match(guide, /BuildPlugin.*Skills\/.*default/i);
  assert.match(guide, /Config\/FilterPlugin\.ini.*\[FilterPlugin\].*\/Skills\//i);
  assert.match(guide, /packaged.*SKILL\.md.*linked files/i);
});

test('Plugin skills distinguish derived classes from shared toolset registration', () => {
  assert.match(guide, /ToolsetRegistry\/AgentSkill\.h/);
  assert.match(guide, /UAgentSkill\b.*Description.*Instructions/);
  assert.match(guide, /Asset Registry.*derived.*\/Script\//i);
  assert.match(guide, /editor.*registers.*UAgentSkillToolset/i);
  assert.match(guide, /GeneratePrompt_Implementation.*side effects/i);
});

test('Plugin skills restrict policy changes to the owning module and preserve other filters', () => {
  assert.match(guide, /SetSkillPathPermissionList\(\).*filter.*not.*register/i);
  assert.match(guide, /game thread.*unique.*owner/i);
  assert.match(guide, /ShutdownModule.*UnregisterOwner\(.*\).*other owner/i);
  assert.match(guide, /allow.*hide.*deny/i);
});

test('Plugin skills treat asset creation and updates as separate writes from file distribution', () => {
  assert.match(guide, /CreateSkill.*UpdateSkill.*editor.*write.*explicit approval/i);
  assert.match(guide, /UpdateSkill.*native.*transient/i);
  assert.match(guide, /dirty.*(?:prove|establish).*sav/i);
});
