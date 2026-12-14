# ECU compatibility and validation

## Release validation

[ECU v0.2.1](https://github.com/mrbusysky/ecu/releases/tag/v0.2.1) is a regular GitHub release. The [main CI run](https://github.com/mrbusysky/ecu/actions/runs/48948924775) passed the following checks at commit `48d8fb9`.

- Node.js 22 and 24 tests on Windows, macOS and Linux.
- Installation and lifecycle checks of the same archive on all three systems. Linux also compared `npx` and `pnpm dlx` previews.
- Quality checks, including type checking, linting, formatting, repository validation and coverage.

The [release workflow](https://github.com/mrbusysky/ecu/actions/runs/48949001013) published the GitHub archive and checksums and synchronized dev. That workflow skipped npm publication.

[ECU 0.2.1 on npm](https://www.npmjs.com/package/@mrbusysky/ecu/v/0.2.1) was published separately. Its tarball matched the GitHub release SHA-256. On Windows with Node.js 26.13.1 and npm 12.2.3, an isolated `npx` test previewed setup, installed files for all three clients, checked status, previewed an update and uninstalled ECU. The test skipped client registration and live Unreal sessions.

## Unreal validation

**13 December 2026 · Windows x64 · Unreal Engine 5.9.0, changelist 61469031**

In disposable projects, an invalid C++ data asset produced process exit 1 despite an internal commandlet result of 0. Correcting the fixture produced exit 0 with both assets valid. Neither validation pass changed the asset hashes. The evidence checker identified the failing asset, accepted the corrected run and rejected a wrong map expectation.

BuildCookRun cooked, staged, packaged and archived a content-only Win64 Development game using the installed engine. The archive launched with NullRHI and loaded `/Engine/Maps/Entry`. There was no native build marker. Evidence checks used the captured logs with reconstructed start bounds. This covers the helper and headless process. Live skill invocation, rendered output, native game compilation and other platforms remain unverified.

**11 December 2026 · Windows x64 · Unreal Engine 5.9.0, changelist 61469031**

The following project and client evidence comes from the development checkout based on ECU 0.1.3. The release checks above did not repeat the Unreal build.

Two generated module tests passed in a disposable UE project. This verified the scaffolder, an Editor build and the headless test runner together. The Runtime module was loaded by the editor. That run did not cover a packaged game, a dedicated server or live model-driven skill execution.

## How to read the matrix

- **Yes** means the client package contains the skill. **—** means it is intentionally absent. These columns measure distribution. They do not certify a model's response.
- **Helper** means an underlying ECU script ran on the disposable project. **Fixture** means an isolated test exercised an example or installer. **Build** means the generated code compiled for the Win64 Development Editor target. **Headless** means UnrealEditor-Cmd ran the automation tests successfully. **Preview** means the editor Python commandlet completed a read-only metadata query.
- **Pending** means this pass has no direct execution evidence. **N/A** means the installer needs no running engine. The OS and engine columns record skill-specific checks. A passing package install alone does not change those columns. They do not imply that every substep or client was exercised.

## Portable client coverage

The [portable clients](docs/installation.md#portable-skills) receive shared skills and role guides by default. [Native hooks and plugins](docs/installation.md#native-hooks-and-plugins) are opt-in per project. They do not enable automatic delegation.

[Installer tests](tests/portable.test.mjs) cover files and helpers. [Adapter tests](tests/native.test.mjs) simulate client events. Verify MCP, hook execution and editor behavior separately in each client.

### Windows client checks for 0.3.0 development

These checks used disposable profiles and a temporary project on Windows x64.

| Client | Observed result |
| --- | --- |
| Claude Code 2.1.278 | Marketplace validation passed with a warning that Claude ignores the `network` field. |
| Codex CLI 0.177.3 | The local marketplace listed `ecu@ecu-managed` as available. |
| Antigravity 1.5.29 | Strict validation passed with 27 skills, four agents, one rule and one hook group. |
| Grok 1.0.13 | `grok inspect --json` found 27 skills and no hooks in the untrusted project. It recognized the same hook in a temporary user profile. Trusted project execution remains unverified. |

The remaining portable clients still need live discovery checks. A launcher reported by `ecu doctor` only confirms a candidate path.

## Skill inventory

| Skill | Claude Code | Codex | Antigravity | Windows | Linux | macOS | UE 5.9 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [add-asset-type](skills/add-asset-type/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-backend-service](skills/add-backend-service/SKILL.md) | Yes | Yes | Yes | Fixture | Pending | Pending | Pending |
| [add-commandlet](skills/add-commandlet/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-dedicated-server](skills/add-dedicated-server/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-details-customization](skills/add-details-customization/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-editor-tab](skills/add-editor-tab/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-mcp-toolset](skills/add-mcp-toolset/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-menu-button](skills/add-menu-button/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-module](skills/add-module/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Build |
| [add-online-service](skills/add-online-service/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-replicated-feature](skills/add-replicated-feature/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [add-settings-page](skills/add-settings-page/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [build](skills/build/SKILL.md) | Yes | Yes | Yes | Build | Pending | Pending | Build |
| [doctor](skills/doctor/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Pending |
| [editor-script](skills/editor-script/SKILL.md) | Yes | Yes | Yes | Preview | Pending | Pending | Preview |
| [fix-bug](skills/fix-bug/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [fix-crash](skills/fix-crash/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [install-agents](scripts/install-codex-agents.mjs) | — | Yes | — | Fixture | Pending | Pending | N/A |
| [install-rules](skills/install-rules/SKILL.md) | Yes | — | — | Fixture | Pending | Pending | N/A |
| [new-editor-plugin](skills/new-editor-plugin/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Build |
| [package-game](skills/package-game/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Headless |
| [plan](skills/plan/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [profile](skills/profile/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [refactor](skills/refactor/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [refactor-clean](skills/refactor-clean/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [review](skills/review/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [test](skills/test/SKILL.md) | Yes | Yes | Yes | Headless | Pending | Pending | Headless |
| [unreal-mcp](skills/unreal-mcp/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [unreal-standards](skills/unreal-standards/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [upgrade-engine](skills/upgrade-engine/SKILL.md) | Yes | Yes | Yes | Pending | Pending | Pending | Pending |
| [validate-content](skills/validate-content/SKILL.md) | Yes | Yes | Yes | Helper | Pending | Pending | Headless |

The inventory includes two supporting skills and the distinct installation commands. The 27 shared commands plus `install-rules` in Claude Code or `install-agents` in Codex give each of those clients 28 commands. Antigravity exposes the 27 shared commands. [Inventory tests](https://github.com/mrbusysky/ecu/blob/main/tests/compatibility.test.mjs) compare the table with the source and both converted layouts.

## Client evidence

| Client | Local evidence | Remaining check |
| --- | --- | --- |
| Claude Code 2.1.278 | Session-only `--plugin-dir` loaded ECU. Validation warned about `network`, a [manifest field supported from 2.1.328](https://code.claude.com/docs/en/plugins/manifest-reference). | The local marketplace command rejected the path as unclassifiable. Recheck marketplace installation on a current supported client. |
| Codex CLI 0.177.1 | Local marketplace installation, listing, removal and reinstall in a temporary Codex home. | Verify actual skill invocation and the Assistant panel separately. |
| Antigravity 1.5.29 | Converted into a temporary folder. Strict validation found 27 skills, four agents, one rule and one hook configuration. | Verify the global install and a live agent session separately. |

The [recovery tests](https://github.com/mrbusysky/ecu/blob/main/tests/recovery.test.mjs) simulate each client's session-start input. They check two pending handoffs, a restart in a different mode and the disappearance of archived notes. This checks hook output without closing a user's editor.

## Repeat the Unreal check

Use a disposable blank project named `EcuLab` with the intended engine association. Set the shell's `UE_ENGINE_DIR` to the directory containing `Engine` if needed. Use the ECU repository root as the working directory. These PowerShell examples assume `$project` points to the disposable folder and `$build` points to the engine's `Build.bat`.

```powershell
node scripts/ue-env.mjs --project "$project"
node scripts/scaffold-plugin.mjs --project "$project" --name EcuLabTool
node scripts/add-module.mjs --plugin "$project/Plugins/EcuLabTool" --name EcuLabCore --type Runtime
node scripts/module-graph.mjs --path "$project" --strict
```

Enable `EcuLabTool` in the disposable descriptor. Check each command for success. With the disposable editor closed, build and run the filter.

```powershell
& $build UnrealEditor Win64 Development "-Project=$project/EcuLab.uproject" -WaitMutex
if ($LASTEXITCODE -ne 0) { throw 'Editor build failed' }
node scripts/run-tests.mjs --project "$project" --filter EcuLabTool
if ($LASTEXITCODE -ne 0) { throw 'Automation failed' }
```

Expect `EcuLabTool.EcuLabToolEditor.Module.IsLoaded` and `EcuLabTool.EcuLabCore.Module.IsLoaded` exactly once, both successful. Verify the process exited zero and the fresh report has no missing or unfinished tests. The recorded Windows run used the bundled UnrealBuildTool directly, a project-local accelerator cache and local compilation.

## Editor Python preview

The disposable project already loaded PythonScriptPlugin. A temporary script used the PythonScript commandlet to query on-disk Static Mesh metadata twice under `/Engine/BasicShapes`. The two sorted lists matched across six meshes. SHA-256 hashes of all nine files in the selected folder matched before and after. The commandlet exited zero. This check covers the editor preview step only. No gameplay script, asset rename or save was involved.

## Managed installation

The source CLI and the locally built npm archive ran in temporary Windows profiles. Codex registered and refreshed the `ecu-managed` marketplace and removed it cleanly. Antigravity validated the generated plugin. Claude Code loaded the managed folder with `--plugin-dir`. The [installer guide](docs/installation.md) explains the difference between copying files and registering clients.

The [archive test](https://github.com/mrbusysky/ecu/blob/main/release/lifecycle.mjs) runs the packaged executable offline in isolated homes. It does not establish persistent client registration, a public npm download or a successful live agent session.

## Next acceptance checks

1. Run the same plan-only task in a clean client session and in the Unreal Assistant panel. Record the command discovered, selected skill, requested file scope and observed output. Keep provider setup and write operations out of this test.
2. Use disposable project assets to check a rename conflict, an approved write and a second preview. Confirm unrelated assets remain unchanged.
3. For each new release, record the [main CI](https://github.com/mrbusysky/ecu/actions/workflows/ci.yml) and publication runs for the exact revision. Keep earlier engine and client results labeled with the versions tested.
4. For a new engine version, add a separate evidence column and extend the inventory test. Retain prior results with the date, target and client versions.
