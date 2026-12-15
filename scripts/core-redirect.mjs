#!/usr/bin/env node
/**
 * Prints the CoreRedirect line for renaming or moving a reflected type or member, so assets and
 * Blueprints saved with the old name still load.
 * Usage: node core-redirect.mjs --kind class|interface|struct|enum|enum-value|property|function --module <Module>
 *        --old <OldName> --new <NewName> [--owner <Class, struct or enum, for members and enum values>]
 *        [--new-module <Module> (types only)] [--plugin <PluginName>]
 */
import { runCli, requireArg, optionalArg } from './lib/cli.mjs';
import { coreRedirect } from './lib/redirects.mjs';

const EXAMPLE = 'node core-redirect.mjs --kind class --module MyToolEditor --old UOldThing --new UNewThing';

runCli((args) => {
  const flags = process.argv.slice(2).filter((arg) => arg.startsWith('--'));
  const options = ['kind', 'module', 'new-module', 'old', 'new', 'owner', 'plugin'];
  if (new Set(flags).size !== flags.length || flags.some((flag) => !options.includes(flag.slice(2)))) {
    throw new Error('Unknown or repeated redirect option. Use ' + EXAMPLE);
  }
  for (const key of Object.keys(args)) requireArg(args, key, EXAMPLE);
  return coreRedirect({
    kind: requireArg(args, 'kind', EXAMPLE),
    module: requireArg(args, 'module', EXAMPLE),
    newModule: optionalArg(args, 'new-module', ''),
    oldName: requireArg(args, 'old', EXAMPLE),
    newName: requireArg(args, 'new', EXAMPLE),
    owner: optionalArg(args, 'owner', undefined),
    plugin: optionalArg(args, 'plugin', ''),
  });
});
