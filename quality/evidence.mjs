import { REPO } from '../cli/version.mjs';

// Keep this list aligned with the required checks, even if a matrix job disappears.
const platforms = ['ubuntu-latest', 'macos-latest', 'windows-latest'];
const tests = platforms.flatMap((os) => [22, 24].map((node) => 'Tests (' + os + ', Node ' + node + ')'));
const lifecycle = platforms.map((os) => 'distribution / lifecycle (' + os + ')');

async function passedRuns(pr, api) {
  const result = await api('actions/runs?event=pull_request&head_sha=' + pr.head.sha + '&per_page=100');
  if (result.total_count !== result.workflow_runs.length) return null;
  const runs = result.workflow_runs.filter(
    (run) =>
      run.event === 'pull_request' &&
      run.head_repository?.full_name === REPO &&
      run.head_sha === pr.head.sha &&
      run.head_branch === pr.head.ref &&
      run.created_at >= pr.created_at,
  );
  if (runs.some((run) => run.status !== 'completed' || run.conclusion !== 'success')) return null;
  const ci = runs.filter((run) => run.path === '.github/workflows/ci.yml');
  if (ci.length !== 1 || !runs.some((run) => run.path === '.github/workflows/submissions.yml')) return null;
  return ci[0];
}

// GitHub reports the source SHA on PR runs and can drop the PR link after merge.
// Each successful matrix step records the actual refs/pull/N/merge checkout instead.
export async function testedMerge(pr, api) {
  const run = await passedRuns(pr, api);
  if (!run || !Number.isSafeInteger(run.id) || !Number.isSafeInteger(pr.number)) return null;
  const result = await api('actions/runs/' + run.id + '/jobs?per_page=100');
  const jobs = new Map(result.jobs.map((job) => [job.name, job]));
  if (result.total_count !== jobs.size || jobs.size !== result.jobs.length) return null;
  if (![...tests, ...lifecycle].every((name) => jobs.get(name)?.conclusion === 'success')) return null;
  const steps = tests.map((name) =>
    jobs
      .get(name)
      .steps.filter((step) => step.conclusion === 'success' && /^(Test|Reuse) refs\/pull\//.test(step.name)),
  );
  const label = steps[0][0]?.name;
  if (!label || steps.some((list) => list.length !== 1 || list[0].name !== label)) return null;
  const match = /^(Test|Reuse) refs\/pull\/(\d+)\/merge at ([0-9a-f]{40})$/.exec(label);
  if (!match || match[2] !== String(pr.number)) return null;
  const full = match[1] === 'Test';
  const expected = full ? 'success' : 'skipped';
  if (['quality / quality', 'distribution / pack'].some((name) => jobs.get(name)?.conclusion !== expected))
    return null;
  return { sha: match[3], full };
}
