# Contributing to ECU

Thanks for helping. ECU is a plugin that helps AI agents write Unreal Engine 5.9 C++ the way Epic does, in Claude Code, Codex and Antigravity.

## Before you start

- **Bugs and ideas:** open an issue with the forms provided. For bugs, include the `doctor` output.
- **Security problems:** report them privately, as [SECURITY.md](SECURITY.md) says.
- **Bigger changes:** open an issue first, so we can agree on the approach before you write it.

## Set up

Use Node.js 24, its bundled npm and [pnpm](https://pnpm.io/installation) for development. Run `pnpm --version` from the checkout to confirm the exact version in `package.json`. The plugin and distributed CLI have no runtime package dependencies. Run `node --test` for the JavaScript suite without installing development tools.

```powershell
git clone https://github.com/mrbusysky/ecu.git
cd ecu
pnpm --version
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
```

### Run the full checks

Use PowerShell 7 (`pwsh`) and the system archive tools (`tar` and, on Unix, `unzip`). The setup supports Windows x64 and macOS and Linux on x64 or ARM64. After installing the development dependencies above, run these commands from the repository root.

```sh
pnpm run tools:setup
pnpm run verify
```

- Keep one development lockfile, `pnpm-lock.yaml`. Use `pnpm add -D -E <name>@<version>` for a reviewed tool and inspect both lockfile documents. [Workspace settings](pnpm-workspace.yaml) disable dependency install scripts and keep release-age checks strict. The two exact ESLint exceptions match the prior npm lock by SHA-512. Remove them on the next ESLint update. The installer supports both `npx` and `pnpm dlx`.
- `pnpm run type-check` runs strict TypeScript without emitting files. [Compiler settings](tsconfig.json) include development TypeScript, title validation and the shared version helpers. Add checked modules incrementally. Keep shipped scripts runnable as JavaScript with no build step.
- `pnpm test` adds the [TypeScript lockfile cases](quality/lockfile.cases.ts) to the JavaScript suite. Use Node 24 for direct execution of development TypeScript.
- Setup downloads ShellCheck, shfmt, PSScriptAnalyzer and actionlint into ignored `.tools/`. Review [the version and SHA-256 pins](quality/tools.json) when updating them. Setup verifies each download before extraction.
- `pnpm run lint` runs ESLint, Markdownlint, shell and PowerShell checks, YAML parsing and workflow checks. Run individual checks with `lint:js`, `lint:markdown`, `lint:shell`, `lint:powershell` or `lint:workflows`.
- `pnpm run format:check` checks the Prettier file list in [package.json](package.json). `pnpm run format` writes only those files. Review the diff before adding files to this list.
- `pnpm run validate` checks text, JSON, command inventories, hook mappings, generated files, release metadata and compatibility. Use portable paths in examples and escape invisible characters in test data.
- `pnpm run verify` combines these checks with the full suite, the 80% line coverage gate and an isolated packaged installation test. It writes local artifacts to `dist/`. It never publishes.

## How ECU is laid out

- `skills/`, `agents/`, `hooks/`, `scripts/`: the Claude Code plugin. **This is the source.** Edit here.
- `.codex-plugin/`, `.agents/plugins/`, `.codex-build/`, `hooks/codex-hooks.json`: the Codex files, **generated** from the source. Never edit them by hand.
- `scripts/install-antigravity.mjs`: converts the source into the Antigravity plugin when a user installs it.

After changing a skill, agent or rule, run:

```powershell
pnpm run build:targets
```

Commit the regenerated Codex files with your change. A test fails if they're out of date.

## What a good change looks like

- **Tests first.** Add or update a test under `tests/` that fails without your change.
- **Small and focused.** Functions stay under 50 code lines and files under 800, the same limits ECU checks in Unreal code.
- **C++ gameplay and shipped modules.** Python is limited to editor tooling as described in [python.md](skills/unreal-standards/references/python.md). ECU doesn't add Blueprint workflows; see `skills/unreal-standards/references/ue6-readiness.md`.
- **Follow Epic's standard.** Unreal rules go in `skills/unreal-standards/references/`. Mark rules that are ECU's own, rather than Epic's, with "(ECU)".
- **Plain words.** Skills and docs use short sentences and US spelling.
- **No new dependencies** without discussing them first.
- **Programs run by absolute path.** Scripts never run a program found in the project folder.

### Adding a command

1. Add `skills/<name>/SKILL.md`, with a `description` saying when to use it.
2. Refer to other files as `${CLAUDE_PLUGIN_ROOT}/...`, and to agents as `ecu:<agent>`. The Codex and Antigravity builds convert these.
3. If the skill has a sentence that only makes sense in Claude Code, add a replacement for each tool in `scripts/lib/targets/overrides.mjs`.
4. Run `pnpm run build:targets` and `pnpm test`.

### Code that runs on Windows, macOS and Linux

The CI matrix covers Windows, Linux and macOS on Node 22 and 24. Report actual results separately from matrix configuration. Keep the [compatibility matrix](COMPATIBILITY.md) current when adding a skill or verifying a new client or platform.

- **Paths:** build them with `path.join` and `path.resolve`. When code produces paths for another system (for example, engine tool paths for macOS), use `path.win32` or `path.posix` explicitly. Compare paths without letter case on Windows.
- **Programs:**
  - start them with `spawnSync(program, args)`, never through a shell or with a command string;
  - use absolute paths for system programs (`System32\reg.exe`, `/bin/ps`);
  - never run a program found in the project folder.
- **Files:**
  - Windows can't delete a folder a process is in, or a file that's open. Tests leave a folder before deleting it.
  - File modes (`0o600`) and the execute bit don't exist on Windows, so skip tests that depend on them there.
- **Text:** read files as UTF-8, strip a leading BOM, and split lines on `/\r?\n/`.
- **Tests:** a test that only makes sense on one system calls `t.skip('why')` on the others. Don't let it fail.

### Adding a hook

Hooks must work in all three tools. Read the input with `readEvent()`, and answer with the `reply*()` functions in `hooks/scripts/lib/harness.mjs`. Add tests for Claude Code, Codex and Antigravity input.

## Distribution

Use [the release guide](docs/releases.md) for version preparation, packaging and handoff to the maintainer. Run `pnpm run release:check`, `pnpm run release:pack` and `pnpm run release:test` for installer changes. The root package stays private to npm. Review the [release automation settings](docs/releases.md#automatic-github-releases) before merging a bot release PR. Automatic releases sign their own tag after main CI. Manual publication requires an existing verified tag. Preserve the Git checkout installation path and test migrations with temporary client homes.

## Pull requests

- Use Conventional Commits for messages and PR titles. Check a title with `pnpm run lint:title "feat: add editor checks"`. Pipe a message to `pnpm run lint:commit`. CI checks the PR title on submission and edits.
- Preview the [release impact](docs/releases.md#preview-the-next-version) with `pnpm run release:plan`. A squash merge uses the final commit message. A regular merge keeps the individual commits. Mark breaking changes with `!` or a `BREAKING CHANGE:` footer.
- Fill in the pull request checklist, and add a line to `CHANGELOG.md`.
- Add changelog lines under **Unreleased** at the top of `CHANGELOG.md`, in the matching group (Added, Changed, Fixed or Removed). Keep the current version until the maintainer prepares a release.
- CI runs the tests on Windows, Linux and macOS. It must pass before a merge.

By contributing, you agree that your work is released under ECU's [MIT license](LICENSE).
