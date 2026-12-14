const STAGES = ['build', 'cook', 'stage', 'package', 'archive'];

export function packageResult(log, exit) {
  const stages = Object.fromEntries(STAGES.map((name) => [name, 'unverified']));
  let last = -1;
  let markerIndex = -1;
  let consistent = true;
  for (const match of log.matchAll(/^\*+ (BUILD|COOK|STAGE|PACKAGE|ARCHIVE) COMMAND (STARTED|COMPLETED) \*+\r?$/gm)) {
    const name = match[1].toLowerCase();
    const index = STAGES.indexOf(name);
    const starting = match[2] === 'STARTED';
    if (index < last || stages[name] !== (starting ? 'unverified' : 'started')) consistent = false;
    stages[name] = starting ? 'started' : 'completed';
    last = index;
    markerIndex = match.index;
  }
  // Installed engines can reuse UnrealGame without a BUILD stage.
  const successes = [...log.matchAll(/^BUILD SUCCESSFUL\r?$/gm)];
  const complete = consistent && stages.build !== 'started' && successes.length === 1 && successes[0].index > markerIndex &&
    STAGES.slice(1).every((name) => stages[name] === 'completed');
  const failed = exit !== 0 || /^BUILD FAILED\r?$/m.test(log);
  return { verdict: failed ? 'failed' : complete ? 'passed' : 'incomplete', stages };
}

export function smokeResult(log, exit, expected) {
  const loads = [...log.matchAll(/^(?:\[[^\]\r\n]*\])*LogLoad: Took [\d.]+ seconds to LoadMap\(([^)\r\n]+)\)\r?$/gm)];
  const observed = loads.at(-1)?.[1] ?? null;
  const failed = exit !== 0 || (observed !== null && observed !== expected) || /Fatal error:/.test(log);
  return { verdict: failed ? 'failed' : observed ? 'passed' : 'incomplete', expected, observed };
}
