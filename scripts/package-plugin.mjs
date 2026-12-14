#!/usr/bin/env node
import { packagePlugin, parsePackageArgs } from './lib/plugin-package.mjs';
import { runEngine, assertIdle } from './lib/build-host.mjs';

try {
  const result = packagePlugin(parsePackageArgs(process.argv.slice(2)), { runEngine, assertIdle });
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
