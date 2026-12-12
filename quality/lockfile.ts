import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isMap, parseAllDocuments } from 'yaml';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mapping(node: unknown): unknown {
  return isMap(node) ? node.toJSON() : undefined;
}

// pnpm 12 records its own pin separately from the project's dependency graph.
export function checkLockfile(manifest: string, source: string): void {
  const pkg: unknown = JSON.parse(manifest);
  if (!record(pkg) || !record(pkg.devDependencies)) throw new Error('Invalid development manifest');

  const documents = parseAllDocuments(source);
  const [tools, project] = documents;
  if (!tools || !project || documents.length !== 2 || documents.some((doc) => doc.errors.length)) {
    throw new Error('Expected two valid pnpm lockfile documents');
  }

  const manager = mapping(tools.getIn(['importers', '.', 'packageManagerDependencies', 'pnpm'], true));
  if (
    !record(manager) ||
    typeof manager.version !== 'string' ||
    !/^\d+\.\d+\.\d+$/.test(manager.version) ||
    manager.specifier !== manager.version ||
    pkg.packageManager !== 'pnpm@' + manager.version
  )
    throw new Error('Lockfile package manager pin differs from package.json');

  const dependencies = mapping(project.getIn(['importers', '.', 'devDependencies'], true));
  if (!record(dependencies) || Object.keys(dependencies).length !== Object.keys(pkg.devDependencies).length) {
    throw new Error('Lockfile dependency list differs from package.json');
  }
  for (const [name, expected] of Object.entries(pkg.devDependencies)) {
    const entry = dependencies[name];
    if (
      !record(entry) ||
      typeof expected !== 'string' ||
      entry.specifier !== expected ||
      typeof entry.version !== 'string' ||
      entry.version.split('(')[0] !== expected
    ) {
      throw new Error('Unexpected lockfile resolution for ' + name);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = (name: string): string => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
  checkLockfile(read('package.json'), read('pnpm-lock.yaml'));
}
