import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** A fresh temp folder that the test removes itself. */
export function makeTempDir(prefix = 'ecu-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/** A minimal Unreal project: one .uproject, optionally an .mcp.json. */
export function makeUnrealProject(root, { name = 'Demo', association = '5.9', mcp } = {}) {
  fs.mkdirSync(root, { recursive: true });
  const uproject = path.join(root, `${name}.uproject`);
  fs.writeFileSync(
    uproject,
    JSON.stringify({ FileVersion: 3, EngineAssociation: association, Modules: [] }, null, '\t'),
  );
  if (mcp) {
    fs.writeFileSync(path.join(root, '.mcp.json'), JSON.stringify(mcp, null, 2));
  }
  return uproject;
}

export function removeDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}
