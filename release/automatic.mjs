import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest } from '../cli/files.mjs';
import { REPO } from '../cli/version.mjs';
import { github, verify, reviewNotes, requireCI } from './gates.mjs';
import { archiveName, check, releasePaths } from './metadata.mjs';
import { history, reader } from './history.mjs';
import { recommend } from './bump.mjs';

function requireRun(env, run, sha) {
  if (
    env.GITHUB_ACTIONS !== 'true' ||
    env.GITHUB_EVENT_NAME !== 'workflow_run' ||
    env.GITHUB_REPOSITORY !== REPO ||
    env.GITHUB_REF !== 'refs/heads/main' ||
    env.ECU_AUTO_RELEASE_ENABLED !== 'true' ||
    !/^[a-f0-9]{40}$/.test(sha) ||
    run?.event !== 'push' ||
    run.head_branch !== 'main' ||
    run.head_repository?.full_name !== REPO ||
    run.head_sha !== sha ||
    run.path !== '.github/workflows/ci.yml' ||
    run.status !== 'completed' ||
    run.conclusion !== 'success'
  )
    throw new Error('Expected successful main CI with automation enabled');
}

function requirePull(candidates, sha, parent, v) {
  const [pr] = candidates;
  if (
    candidates.length !== 1 ||
    !pr.merged_at ||
    pr.merge_commit_sha !== sha ||
    pr.base?.ref !== 'main' ||
    pr.base.repo?.full_name !== REPO ||
    pr.head.repo?.full_name !== REPO ||
    pr.user?.login !== 'github-actions[bot]' ||
    pr.title !== 'chore: release ECU ' + v ||
    !pr.body?.includes('Prepare ECU ' + v + ' from ' + parent + '.')
  )
    throw new Error('Expected the merged bot release PR for the previous main revision');
}

// A workflow_run receives the default branch tip. Never check out upstream PR code.
export async function inspect({ env, run, v, root, git, api }) {
  const sha = env.GITHUB_SHA;
  requireRun(env, run, sha);
  if (git('rev-parse', '--verify', 'HEAD').trim() !== sha || (await api('branches/main')).commit.sha !== sha)
    throw new Error('The main tip changed since CI');
  const pulls = await api('commits/' + sha + '/pulls');
  const candidates = pulls.filter((pr) => pr.head?.ref === 'automation/ecu-release');
  if (!candidates.length) return null;
  const parent = git('rev-parse', '--verify', 'HEAD^1').trim();
  requirePull(candidates, sha, parent, v);
  const paths = git('diff', '--no-renames', '--name-only', parent, sha, '--').trim().split('\n');
  const allowed = releasePaths(v);
  if (paths.length !== allowed.size || paths.some((file) => !allowed.has(file)))
    throw new Error('Unexpected release paths');
  const previous = JSON.parse(git('show', parent + ':package.json')).version;
  const { commits } = history(previous, git, undefined, parent);
  const plan = recommend(previous, commits);
  if (!plan.ready || plan.next !== v) throw new Error('Version differs from the reviewed recommendation');
  reviewNotes(root, v);
  return 'v' + v;
}

export async function guard(input) {
  const { env, root, api, v } = input;
  const tag = await inspect(input);
  if (!tag || tag !== env.RELEASE_TAG) throw new Error('No matching release tag proposal');
  const name = archiveName(v);
  const hash = digest(fs.readFileSync(path.join(root, 'dist', name)));
  const sums = fs.readFileSync(path.join(root, 'dist/SHA256SUMS'), 'utf8');
  if (env.ARCHIVE_SHA !== hash || sums !== hash + '  ' + name + '\n')
    throw new Error('Unexpected archive or checksum manifest');
  if ((await api('git/ref/tags/' + tag, true)) === null) {
    await requireCI(env.GITHUB_SHA, api);
    return 'create';
  }
  await verify(v, api, env, root);
  return 'resume';
}

export async function runAutomation(mode, input) {
  const { env } = input;
  if (mode === 'guard') {
    const state = await guard(input);
    fs.appendFileSync(env.GITHUB_OUTPUT, 'state=' + state + '\n');
  } else if (mode === 'detect') {
    const tag = await inspect(input);
    fs.appendFileSync(env.GITHUB_OUTPUT, 'tag=' + (tag ?? '') + '\n');
    fs.appendFileSync(
      env.GITHUB_STEP_SUMMARY,
      tag
        ? 'Release PR verified for ' + tag + '.\n'
        : 'No merged ECU release PR on this revision. No tag or release requested.\n',
    );
  } else throw new Error('Expected detect or guard');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  const env = process.env;
  const run = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).workflow_run;
  const input = { env, run, v: check(root), root, git: reader(root), api: github };
  await runAutomation(process.argv[2], input);
}
