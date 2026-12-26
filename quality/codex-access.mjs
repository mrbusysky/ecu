// Offline prerequisite for isolated Windows evaluations. Never launch a model here.
const instruction = /^(?:\.agents|\.codex-build)\/skills\/[a-z0-9-]+\/(?:SKILL|references\/[a-z0-9-]+)\.md$/;

function expectedDigest(file, hashes) {
  const digest = hashes[file];
  if (typeof file !== 'string' || !instruction.test(file) || !/^[a-f0-9]{64}$/i.test(digest)) {
    throw new Error('Expected a frozen ECU instruction path and SHA-256.');
  }
  return digest.toLowerCase();
}

// run uses the same trusted Codex binary and disposable cwd as the eventual trial.
export function prepareWindowsShell({ windowsSandbox, shell, files, hashes }, run) {
  if (!['elevated', 'mxc', 'unelevated'].includes(windowsSandbox)) {
    throw new Error('Supply the existing, policy-approved Windows sandbox. Do not choose a fallback.');
  }
  if (!/^[a-z]:[\\/](?:.*[\\/])?(?:pwsh|powershell)\.exe$/i.test(shell)) {
    throw new Error('Supply the absolute path of the PowerShell executable used by this Codex client.');
  }
  const paths = [...new Set(files)];
  const expected = paths.map((file) => expectedDigest(file, hashes));
  if (!paths.some((file) => file.endsWith('/SKILL.md'))) throw new Error('Missing ECU entry.');
  // --ignore-user-config also drops the selected Windows sandbox implementation.
  const settings = ['-c', 'approval_policy="never"', '-c', 'windows.sandbox="' + windowsSandbox + '"'];
  const literals = paths.map((file) => "'" + file + "'").join(',');
  const result = run([
    ...settings,
    'sandbox',
    '--include-managed-config',
    '--permission-profile',
    ':read-only',
    '--',
    shell,
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    '(Get-FileHash -Algorithm SHA256 -ErrorAction Stop -LiteralPath ' + literals + ').Hash',
  ]);
  const actual = String(result.stdout ?? '')
    .trim()
    .toLowerCase()
    .split(/\s+/);
  if (result.status !== 0 || actual.length !== expected.length || actual.some((h, i) => h !== expected[i])) {
    throw new Error('Codex instruction read failed or content changed. Stop before model use.');
  }
  return [
    'exec',
    '--json',
    '--ignore-user-config',
    '--sandbox',
    'read-only',
    ...settings,
    '--no-subagents',
    '-c',
    'web_search="disabled"',
    '-c',
    'features.apps=false',
    '-c',
    'features.plugins=false',
  ];
}
