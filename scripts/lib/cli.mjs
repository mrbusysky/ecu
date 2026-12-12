/** Small helpers shared by the command-line scripts. */

/** Parses `--key value` and `--flag` pairs. Unknown keys are kept; callers check what they need. */
export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) throw new Error(`Unexpected argument "${token}".`);
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

/** The value of a required `--key`, or a clear error. */
export function requireArg(args, key, example) {
  const value = args[key];
  if (typeof value !== 'string' || value === '') {
    throw new Error(`Missing --${key}. Example: ${example}`);
  }
  return value;
}

/** The value of an optional `--key`, or `fallback` when it is missing or given without a value. */
export function optionalArg(args, key, fallback) {
  const value = args[key];
  return typeof value === 'string' && value !== '' ? value : fallback;
}

/** Runs `main` (sync or async), prints its result as JSON, and turns any error into exit code 1 with the message on stderr. */
export async function runCli(main) {
  try {
    const result = await main(parseArgs(process.argv.slice(2)));
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
