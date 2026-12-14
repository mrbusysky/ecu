import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeTempDir, makeUnrealProject, removeDir } from './helpers.mjs';
import { engineTools } from '../scripts/lib/engine.mjs';

const runner = () => import('../scripts/build-project.mjs');
function fixture(t) {
  const base = fs.realpathSync(makeTempDir('ecu editor '));
  t.after(() => removeDir(base));
  function put(name, content = '') {
    const file = path.join(base, name);
    fs.mkdirSync(path.dirname(file), {recursive:true});
    fs.writeFileSync(file, content);
    return file;
  }
  const project = makeUnrealProject(path.join(base,'Game'), {association:'../SDK'});
  put('SDK/Engine/Build/Build.version','{"MajorVersion":5,"MinorVersion":9,"Changelist":123}');
  const tools = engineTools(path.join(base,'SDK'), process.platform);
  put(path.relative(base,tools.build));
  if (process.platform==='win32') put('SDK/Engine/Build/BatchFiles/Clean.bat');
  const source=put('Game/Source/Studio.Target.cs','Type = TargetType.Editor;');
  const calls=[];
  const io={idle:()=>{}, run:(_tool,args)=>{
    calls.push(args);
    if (args.includes('-Mode=QueryTargets')) fs.writeFileSync(args.find(a=>a.startsWith('-Output=')).slice(8),JSON.stringify({Targets:[{Name:'Studio',Type:'Editor',Path:source}]}));
    else if (args.includes('-ProjectFiles')) put('Game/Demo.sln','Demo');
    else if (!args.some(a=>a.startsWith('-Target='))) put('Game/Binaries/'+({win32:'Win64',darwin:'Mac',linux:'Linux'}[process.platform])+'/Studio.target','{"TargetName":"Studio"}');
    return {status:0, stdout:'Result: Succeeded',stderr:''};
  }};
  return {base,source,project,calls,put,io};
}

test('inert preview resolves custom targets and refuses ambiguous project directories',async t=>{
  const {perform}=await runner();
  const f=fixture(t);
  const preview=perform({project:f.project},f.io);
  assert.equal(preview.target,'Studio');
  assert.equal(preview.mode,'build');
  assert.equal(f.calls.length,0);
  assert.ok(!fs.existsSync(path.join(f.base,'Game/Saved')));
  makeUnrealProject(path.dirname(f.project),{name:'Other'});
  assert.throws(()=>perform({project:path.dirname(f.project)}, f.io),/multiple|ambiguous/i);
  assert.equal(perform({project:f.project},f.io).target,'Studio');
});
test('editing code after handoff or after success invalidates its evidence', async t=>{
  const {perform}=await runner();
  const f=fixture(t);
  const opts={project:f.project,mode:'regenerate-build'};
  const ready=perform({...opts,prepare:true},f.io);
  assert.match(fs.readFileSync(ready.launcher,'utf8'),/--execute/);
  assert.equal(f.calls.length,0);
  const result=perform({...opts,execute:true,expect:ready.digest},f.io);
  assert.equal(result.state,'success');
  assert.deepEqual(f.calls.map(a=>a[0]),['-Mode=QueryTargets','-ProjectFiles','Studio']);
  assert.equal(perform({...opts,status:true},f.io).state,'success');
  fs.appendFileSync(f.source,'// edit');
  assert.equal(perform({...opts,status:true},f.io).state,'stale');
  assert.throws(()=>perform({...opts,execute:true,expect:ready.digest},f.io),/changed|stale/i);
  assert.equal(f.calls.length,3);
});
test('unknown host, unconfirmed clean, and unsupported reset stop before writes',async t=>{
  const {perform}=await runner();
  const f=fixture(t);
  const opts={project:f.project,execute:true};
  assert.throws(()=>perform(opts,{...f.io,idle:()=>{throw Error('editor active')}}),/editor active/);
  assert.throws(()=>perform({...opts,mode:'clean-build'},f.io),/confirm|preview/i);
  assert.throws(()=>perform({...opts,mode:'reset-build'},f.io));
  assert.throws(()=>perform({...opts,mode:'other'},f.io));
  assert.equal(f.calls.length,0);
});
test('a failing engine stops subsequent stages and preserves its exit code',async t=>{
  const {perform}=await runner();
  const f=fixture(t);
  const opts={project:f.project,mode:'regenerate-build'};
  const bad={...f.io,run:(tool,args)=>args.includes('-ProjectFiles')?{status:7,stdout:'failed',stderr:''}:f.io.run(tool,args)};
  const failed=perform({...opts,execute:true},bad);
  assert.equal(failed.state,'failed');
  assert.equal(failed.exitCode,7);
  assert.equal(f.calls.length,1);
  assert.equal(perform({...opts,status:true},f.io).state,'failed');
});
test('Windows shell expansion is rejected and POSIX tool paths stay separate',async()=>{
  const {engineSpawn,assertIdle}=await import('../scripts/lib/build-host.mjs');
  for(const arg of ['%PATH%','a!b','foo"bar','a\nb','a&b'])assert.throws(()=>engineSpawn('C:\\UE\\Build.bat',[arg],'win32'));
  const plan=engineSpawn('/UE 5/Build.sh',['-Project=/game dir/a.uproject'],'linux');
  assert.deepEqual(plan.args,['-Project=/game dir/a.uproject']);
  assert.throws(()=>assertIdle(null));
  assert.throws(()=>assertIdle('UnrealEditor-Cmd.exe'));
  assert.throws(()=>assertIdle('dotnet UnrealBuildTool.dll'));
});
