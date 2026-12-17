import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFrontmatter } from '../scripts/lib/targets/text.mjs';

const read = (file) => readFileSync(new URL('../skills/' + file, import.meta.url), 'utf8');
const guide = (name) => read('unreal-standards/references/' + name + '.md');
const abilities = () => guide('gameplay-abilities');

test('trace-ability uses the shared read-only guide for supplied records and scopes tag reads', () => {
  const { data, body } = parseFrontmatter(read('trace-ability/SKILL.md'));
  assert.match(data.description, /Gameplay Ability System.*activation.*grants.*Gameplay Tag.*prediction/i);
  assert.equal(data['argument-hint'], '<question>');
  assert.notEqual(data['disable-model-invocation'], true);
  assert.ok(body.includes('`$ARGUMENTS`'));
  const route = body.split('\n\n').find((p) => p.includes('/references/gameplay-abilities.md'));
  assert.match(route, /before answering.*records.*supplied/i);
  assert.match(route, /for Gameplay Tag comparisons.*gameplay-tags\.md/i);
  assert.match(route, /read-only.*unavailable.*supplied evidence only.*stop/i);
  assert.match(body, /input and widget.*until.*ability system/i);
});

test('confirmed GAS calls and explicit questions route before repairs or discovery', () => {
  for (const name of ['fix-bug', 'unreal-mcp']) {
    const { data, body } = parseFrontmatter(read(name + '/SKILL.md'));
    assert.match(data.description, /Gameplay Ability System/i);
    const route = body.split('\n\n').find((p) => p.includes('/references/gameplay-abilities.md'));
    assert.ok(route, name);
    assert.match(route, /GAS.*confirmed.*call.*spec.*actor info.*prediction/i);
    if (name === 'fix-bug') assert.match(route, /stop before.*tests.*fix/i);
    else assert.match(route, /skip discovery.*first missing fact/i);
  }
  const section = guide('networking').split('### Gameplay Ability System')[1].split('\n## ')[0];
  assert.match(section, /gameplay-abilities\.md.*stop/i);
  assert.match(section, /separately authorized.*(?:cancel|refresh)/i);
  assert.ok(section.indexOf('gameplay-abilities.md') < section.search(/cancel|refresh/i));
});

test('an authoritative grant inventory and a stale avatar require different evidence', () => {
  const text = abilities();
  assert.match(text, /owner.*avatar.*possession/i);
  assert.match(text, /RefreshAbilityActorInfo.*stored.*pawn/i);
  assert.match(text, /complete.*authoritative.*pending/i);
  assert.match(text, /simulated.*(?:absence|missing|lack)/i);
  assert.match(text, /GetGrantedAbilities.*(?:no|omit).*spec handle/i);
  assert.match(text, /for each player.*earlier.*activation.*commit.*grant history.*avatar assignment/i);
});

test('tag checks preserve container, predicate direction and execution evidence', () => {
  const text = guide('gameplay-tags');
  assert.match(text, /HasTagExact.*explicit/i);
  assert.match(text, /child matches its parent.*reverse fails/i);
  assert.match(text, /HasAll.*HasAny/);
  assert.match(text, /source.*target.*absent.*empty/i);
  const verdict = text.split('\n').find((line) => line.includes('execution unverified'));
  assert.ok(verdict, 'Keep predicted matches separate from observed execution');
  assert.match(verdict, /name.*tag.*both containers.*(?:verdict|finding)/i);
  assert.match(verdict, /target cannot satisfy an owner requirement/i);
  assert.match(text, /GetTagInfo.*dictionary.*ownership/i);
  assert.match(text, /ListTags.*empty parent.*dictionary/i);
  assert.match(text, /offline.*no editor calls/i);
  assert.match(text, /authorized.*unreal-mcp\/SKILL\.md.*unavailable.*stop/i);
  assert.match(text, /would pass.*(?:ran|executed)/i);
  assert.match(verdict, /earlier rejection.*would pass.*execution unverified/i);
  assert.doesNotMatch(text, /gameplay-abilities\.md/);
  assert.match(abilities(), /only (?:when|for|if).*tag.*gameplay-tags\.md/i);
});

test('local prediction, commit and server reconciliation remain independent', () => {
  const text = abilities();
  assert.match(text, /TryActivateAbility.*request.*commit/i);
  assert.match(text, /run.*connection.*spec.*prediction key/i);
  assert.match(text, /never join by key alone/i);
  assert.match(text, /server.*accept.*reject/i);
  assert.match(text, /(?:rebound|return to).*correction/i);
  assert.match(text, /commit.*effect application.*target.*outcome.*cancel/i);
  assert.match(text, /GetAttributeValues.*(?:failed|failure).*zero/i);
  assert.match(text, /report.*authoritative payment.*separately.*commit/i);
  assert.match(text, /GetActiveEffects.*inhibit.*dynamic.*cooldown/i);
});

test('read-only GAS diagnosis rejects mutations and speculative native reads', () => {
  const text = abilities();
  assert.match(text, /supplied.*no editor calls/i);
  assert.match(text, /never.*grant.*activat.*(?:tag|effect)/i);
  assert.match(text, /do not (?:recommend|propose).*grant.*avatar/i);
  assert.match(text, /(?:never|do not).*CanActivateAbility.*Blueprint/i);
  assert.match(text, /(?:stale|unresolved).*TryLoad/);
  assert.match(text, /GetActorLabel.*(?:create|assign)/i);
  assert.match(text, /before.*GetAttributeValues.*owner.*same ASC.*stop/i);
  assert.match(text, /(?:error|failed).*empty.*(?:unknown|unverified)/i);
  assert.match(text, /(?:restricted|filtered).*stop.*bypass/i);
  assert.match(text, /PIE.*IsDirty.*GetCurrentLevel/i);
});
