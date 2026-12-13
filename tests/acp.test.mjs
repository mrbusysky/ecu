import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempDir, removeDir } from './helpers.mjs';
import { execute } from '../cli/ecu.mjs';
import { acpLaunchers, probeAcp } from '../cli/acp.mjs';

test('UE searches absolute PATH entries before the Windows npm fallback and needs node for that fallback', (t) => {
  const home = makeTempDir();
  t.after(() => removeDir(home));
  const bin = path.join(home, 'bin');
  const npm = path.join(home, 'npm');
  for (const dir of [bin, npm]) fs.mkdirSync(dir);
  const file = (dir, name) => fs.writeFileSync(path.join(dir, name), '');
  file(bin, 'codex.exe');
  file(npm, 'codex-acp.cmd');
  const env = { PATH: 'relative;' + bin, APPDATA: home, PATHEXT: '.exe;.cmd' };
  const get = () => acpLaunchers(env, 'win32');
  assert.equal(get().codex.path, null);
  file(bin, 'node.exe');
  assert.equal(get().codex.path, path.join(npm, 'codex-acp.cmd'));
  file(bin, 'codex-acp.exe');
  assert.equal(get().codex.path, path.join(bin, 'codex-acp.exe'));
  assert.equal(get().claude.path, null);
  file(bin, 'agy.exe');
  assert.equal(get().antigravity.path, path.join(bin, 'agy.exe'));
  file(bin, 'claude-agent-acp.cmd');
  assert.equal(fs.existsSync(get().claude.path), true);
});

test('ACP sends only initialize and distinguishes incompatible versions, failures and timeouts', async () => {
  const probe = (source, ms) => probeAcp({ path: process.execPath, args: ['-e', source] }, ms);
  const agent = 'process.stdin.once("data",b=>{const req=JSON.parse(b);if(req.method==="initialize")console.log(JSON.stringify({jsonrpc:"2.0",id:req.id,result:{protocolVersion:VERSION}}))})';
  assert.equal(await probe(agent.replace('VERSION', '1')), 'ready');
  assert.equal(await probe(agent.replace('VERSION', '9')), 'incompatible');
  assert.equal(await probe('process.exit(1)'), 'failed');
  assert.equal(await probe('setInterval(()=>{},1000)', 50), 'timeout');
  assert.equal(await probeAcp({ path: null }), 'missing');
});

test('doctor only checks configured MCP endpoints on request and omits URL details', async (t) => {
  const home = makeTempDir();
  t.after(() => removeDir(home));
  const project = path.join(home, 'private', 'Project');
  fs.mkdirSync(project, { recursive: true });
  fs.writeFileSync(path.join(project, 'Demo.uproject'), '{}');
  const marker = 'ecu-mcp-query-marker';
  const url = 'http://127.0.0.1:1/mcp?test=' + marker;
  fs.writeFileSync(path.join(project, '.mcp.json'), JSON.stringify({ 'unreal-mcp': { url } }));
  const report = await execute(['doctor', '--project', project, '--probe-mcp'], { home });
  assert.ok(['down', 'unknown'].includes(report.environment.mcp.claude));
  assert.equal(report.environment.mcp.codex, 'unconfigured');
  assert.ok(!JSON.stringify(report).includes(marker));
  await assert.rejects(execute(['doctor', '--probe-mcp'], { home }), /project/i);
});
