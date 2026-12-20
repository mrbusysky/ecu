#!/usr/bin/env node
/** Find type and function declarations in local Unreal module headers. See README, Helper scripts. */
import { requireArg, runCli } from './lib/cli.mjs';
import { lookupApi } from './lib/ue-api.mjs';

runCli(args => {
  const flags = process.argv.slice(2).filter(arg => arg.startsWith('--'));
  const usage = 'Use --symbol Type::Method or --query NameFragment, optionally with --path <project, plugin, engine or module>.';
  if (flags.some(flag => !['--symbol', '--query', '--path'].includes(flag)) ||
      new Set(flags).size !== flags.length || (args.symbol === undefined) === (args.query === undefined)) {
    throw new Error(usage);
  }
  const exact = args.symbol !== undefined;
  const name = requireArg(args, exact ? 'symbol' : 'query', usage);
  if (!/^[A-Za-z_]\w*(?:::[A-Za-z_]\w*)*$/.test(name)) throw new Error(usage);
  const target = args.path === undefined ? undefined : requireArg(args, 'path', usage);
  return lookupApi(name, { exact, target });
});
