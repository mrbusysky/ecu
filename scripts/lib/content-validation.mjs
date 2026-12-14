// UE 5.9 English full logs can omit the aggregate summary even on success.
const ASSET = /^(?:\[[^\]\r\n]*\])*AssetCheck: [^'\r\n]+'([^'\r\n]+)' (contains valid data(?:, but has warnings)?|contains invalid data|has no data validation)\.\r?$/gm;
const SUMMARY = /Files Checked: (\d+), Passed: (\d+), Failed: (\d+), Skipped: (\d+), Unable to validate: (\d+)/g;

function aggregate(match) {
  if (!match) return null;
  const [checked, passed, failed, skipped, unable] = match.slice(1).map(Number);
  return { checked, passed, failed, skipped, unable };
}

function completeRun({ starts, ends, outcomes, records, summaries, summary }) {
  const checked = records.length;
  return checked > 0 && starts.length === 1 && Number(starts[0][1]) === checked &&
    ends.length === 1 && outcomes.length === 1 &&
    starts[0].index < records[0].index && records.at(-1).index < ends[0].index && ends[0].index < outcomes[0].index &&
    summaries.length <= 1 && (!summary || (summary.checked === checked && summary.passed === checked &&
      summary.skipped === 0 && summary.unable === 0));
}

export function validationResult(log, exit, expected) {
  const records = [...log.matchAll(ASSET)];
  const actual = new Set(records.map((m) => m[1]));
  const invalid = records.filter((m) => m[2] === 'contains invalid data').map((m) => m[1]);
  const unable = records.filter((m) => m[2] === 'has no data validation').map((m) => m[1]);
  const summaries = [...log.matchAll(SUMMARY)];
  const summary = aggregate(summaries[0]);
  const starts = [...log.matchAll(/LogContentValidation: Display: Starting to validate (\d+) assets?\b/g)];
  const ends = [...log.matchAll(/Commandlet DataValidationCommandlet_\d+ finished execution \(result (-?\d+)\)/g)];
  const outcomes = [...log.matchAll(/LogInit: Display: (Success|Failure) - (\d+) error\(s\), (\d+) warning\(s\)/g)];
  const warnings = outcomes.length === 1 ? Number(outcomes[0][3]) : null;
  const checked = records.length;
  const failed = exit !== 0 || invalid.length > 0 || summaries.some((m) => Number(m[3]) > 0) ||
    ends.some((m) => Number(m[1]) !== 0) || outcomes.some((m) => m[1] === 'Failure' || Number(m[2]) > 0) ||
    /Data validation FAILED\.|AssetCheck: Error:/.test(log);
  const wanted = new Set(expected);
  const complete = !unable.length && actual.size === checked && expected.length === checked &&
    wanted.size === checked && expected.every((name) => actual.has(name)) &&
    completeRun({ starts, ends, outcomes, records, summaries, summary });
  const counts = summary ?? (checked ? {
    checked, passed: checked - invalid.length - unable.length, failed: invalid.length, skipped: null, unable: unable.length,
  } : null);
  return { verdict: failed ? 'failed' : complete ? 'passed' : 'incomplete', counts, warnings, invalid, unable,
    missing: expected.filter((name) => !actual.has(name)), unexpected: [...actual].filter((name) => !wanted.has(name)) };
}
