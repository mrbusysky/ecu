# Contributing to ECU

**Branch from `dev`, push your own branch, then open a pull request (PR) into `mrbusysky/ecu:dev`.** If you only want to use ECU, follow the [installation guide](docs/installation.md) instead. Maintainers handle [promotion to main and releases](docs/releases.md#promote-dev-and-approve-a-release). You can contribute without an Unreal Engine installation, a signing key or a publishing token.

## Your first pull request

### 1. Start from dev

#### Choose a branch name and title

We recommend a lowercase branch prefix, a slash and a short description with hyphens. GitHub checks the **PR title**. Use the same format for commit summaries. The examples below pair each branch with a title.

| Change | Suggested branch | Commit summary and PR title | Release impact before 1.0 |
| --- | --- | --- | --- |
| Documentation | `docs/clarify-checks` | `docs: clarify how to run checks` | None |
| Bug fix | `fix/preserve-settings` | `fix: preserve existing settings` | Patch |
| Performance | `perf/faster-startup` | `perf: reduce startup time` | Patch |
| Feature | `feature/editor-checks` | `feat: add editor checks` | Minor |
| Breaking change | `feature/replace-config` | `feat(cli)!: replace the config format` | Minor |
| Tests | `test/cover-rollback` | `test: cover failed rollbacks` | None |
| Automation | `ci/check-archives` | `ci: verify release archives` | None |

Write `type: short description` in one line of at most 100 characters. Use a lowercase type, a space after the colon and no final period. An optional scope identifies the area, as in `fix(cli): preserve existing settings`. Add `!` before the colon for breaking changes and explain the migration in the PR. Other maintenance types include `build`, `chore`, `refactor` and `style`.

#### Create your branch

**Using a fork.** [Fork ECU](https://github.com/mrbusysky/ecu/fork) on GitHub. Replace `YOUR-USERNAME` with your GitHub name. Here `origin` is your fork and `upstream` is the original ECU repository. Fetching `dev` from upstream works even if your fork only contains `main`. If you already cloned your fork and added upstream, start at `git fetch` inside the checkout.

```sh
git clone https://github.com/YOUR-USERNAME/ecu.git
cd ecu
git remote add upstream https://github.com/mrbusysky/ecu.git
git fetch upstream dev
git switch --no-track -c docs/clarify-checks upstream/dev
```

**With write access to ECU.** If `origin` points to `mrbusysky/ecu`, run `git fetch origin dev` followed by `git switch --no-track -c docs/clarify-checks origin/dev` instead.

**In GitHub Desktop.** If your clone has an up-to-date `dev`, select it under **Current branch**, fetch and pull any changes, then choose **New branch**. Enter `docs/clarify-checks`, confirm the starting branch is `dev` and select **Create branch**. If your fork lacks `dev`, use the fork commands above and open that checkout in Desktop.

Replace `docs/clarify-checks` with your own branch name. For a larger change, [open an issue](https://github.com/mrbusysky/ecu/issues/new/choose) first to agree on the approach. Report security problems [privately](SECURITY.md).

### 2. Make one change and check it

Choose the row that matches your work. Use Node.js 24 with npm for the commands below. ECU's JavaScript runs without a compile step.

| Change | What to run from the repository root |
| --- | --- |
| README or documentation | Preview the Markdown, check links and try changed commands in a disposable folder. With development dependencies installed, run `pnpm run lint:markdown`. |
| Skills, agents or Unreal rules | Edit the [source files](#how-ecu-is-laid-out), run `node scripts/build-targets.mjs`, then `node --test tests/targets.test.mjs`. Include the regenerated files in your commit. |
| JavaScript, hooks or CLI behavior | Add a regression test and run `node --test`. The JavaScript suite runs without installing development dependencies. |
| Installer, packaging, development tools or workflows | [Run the full checks](#run-the-full-checks). This includes building and testing the local archive. |

If you run the full checks, you can skip the individual checks above. Regenerate changed targets first. Include a line in [Unreleased](CHANGELOG.md#unreleased) under Added, Changed, Fixed or Removed. Leave the version numbers alone.

### 3. Commit and push your branch

Check that your topic branch is selected before committing. A commit saves the change locally. A push sends those commits to GitHub. Choose either method below.

#### GitHub Desktop

1. In **Changes**, select only the files for this PR and review the diff.
2. In **Summary**, enter `docs: clarify how to run checks`. Use **Description** for the reason and the checks you ran. For example, “Clarify which checks apply to documentation edits. Previewed the README and checked its links.”
3. Select **Commit … to docs/clarify-checks**. Verify the branch name on the button first.
4. Select **Publish branch** the first time. For later commits on that branch, select **Push origin**. [GitHub’s push guide](https://docs.github.com/en/desktop/making-changes-in-a-branch/pushing-changes-to-github-from-github-desktop) shows the controls.

#### Terminal

Check the current branch and the push URL for `origin`. If you're contributing from a fork, the URL should point to your fork. This example assumes you edited the README and changelog.

```sh
git status --short --branch
git remote get-url --push origin
git add README.md CHANGELOG.md
git diff --cached
git commit -m "docs: clarify how to run checks"
git push -u origin HEAD
```

`HEAD` means your current branch. The first push sets its tracking branch on `origin`. After review, commit any fixes on the same branch and run `git push` to update the existing PR. If GitHub denies write access, check that you are signed in and pushing to your fork.

### 4. Open the PR

1. Select **Preview Pull Request** in Desktop or **Compare & pull request** on GitHub. Set **base** to `mrbusysky/ecu` → `dev` and **compare** to your fork or repository → `docs/clarify-checks`. If GitHub defaults to `main`, change it to `dev`. The required `title` check rejects contributor PRs into `main`, including those from forks with a branch named `dev`. Resolve review conversations and wait for CI. Pushing a new reviewable commit dismisses earlier approvals.
2. Replace any title generated from your branch name with a [Conventional Commit title](#choose-a-branch-name-and-title). For this example, enter `docs: clarify how to run checks`. Both `docs/clarify-checks` and `Docs/clarify checks` fail the title check. With development dependencies installed, preview the title using `pnpm run lint:title "docs: clarify how to run checks"`.
3. Fill in **What this changes** and **Tested with** in the [PR template](.github/PULL_REQUEST_TEMPLATE.md). Explain the problem, what changed and what you actually tested. For example, “Previewed the README and checked both links on Windows. No runtime changes.” Mention any checks you could not run.
4. Review the diff and select **Create pull request**. Wait for CI. If the title check fails, edit the PR title directly on GitHub. The check runs again without a new commit. For code fixes, push to the same branch. Seeing `release-plan` and `release-promotion` skipped on a PR is expected.

The title check previews this PR’s impact on its own. After merge, dev CI previews the full batch. Only the repository owner can [request preparation](docs/releases.md#request-release-preparation) for a specific dev commit. Keep the title in the final GitHub merge message or use it as the squash subject. A rebase puts each commit on dev, so each needs a conventional subject. Before 1.0, `fix:` bumps the patch and both `feat:` and `feat!:` bump the minor. Mark breaking changes with `!` even during 0.x. See [how ECU chooses the next version](docs/releases.md#preview-the-next-version).

## README translations

The [English README](README.md) is the reference for ECU behavior. The localized guides group related topics so readers can follow a workflow in their language. To review one, open it from the language menu and compare setup, diagnostics, build handoffs, packaging and recovery with the English instructions. Flag ambiguous wording and mention which steps you actually tried.

Edit `docs/<locale>/README.md` directly. Keep command signatures, target IDs, file names, configuration keys and section anchors intact. Translate the example request in your own words. For a new language, add the locale to `tests/translations.test.mjs` and update the language menu in every README. Open your PR against `dev`.

Run `node --test tests/translations.test.mjs` and `pnpm run lint:markdown`. Preview the language links, tables and code on GitHub at narrow and wide widths. The automated checks compare commands and targets, verify required sections and follow local links. Review the meaning of changed English instructions with a fluent speaker.

## Run the full checks

Use Node.js 24 with its bundled npm, [pnpm](https://pnpm.io/installation) and `tar`. On macOS and Linux, also install PowerShell 7 (`pwsh`) and `unzip`. On Windows, lint uses `pwsh` when available and falls back to Windows PowerShell 5.1. The setup supports Windows x64, plus macOS and Linux on x64 or ARM64. Check that `pnpm --version` matches `packageManager` in [package.json](package.json). The C++ formatting test skips if `clang-format` is missing from your PATH.

Set up once per checkout. Repeat the relevant step when the lockfile or tool pins change.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run tools:setup
```

Then run one command before submitting.

```sh
pnpm run verify
```

It runs type checks, lint, formatting checks, repository validation, the full suite with an 80% line coverage gate, and an isolated package installation test. It writes local artifacts to `dist/` and never publishes. You can skip separate runs of `pnpm test`, `release:pack` and `release:test` after it passes.

### Individual checks and tool updates

- Keep one development lockfile, `pnpm-lock.yaml`. Use `pnpm add -D -E <name>@<version>` for a reviewed tool and inspect both lockfile documents. [Workspace settings](pnpm-workspace.yaml) disable dependency install scripts and keep release-age checks strict. The two exact ESLint exceptions match the prior npm lock by SHA-512. Remove them on the next ESLint update. The [GitHub archive](docs/installation.md#install-from-a-github-release) works with both `npx` and `pnpm dlx` without an npm publication.
- `pnpm run type-check` runs strict TypeScript without emitting files. [Compiler settings](tsconfig.json) include development TypeScript, title validation and the shared version helpers. Add checked modules incrementally. Keep shipped scripts runnable as JavaScript with no build step.
- `pnpm test` adds the [TypeScript lockfile cases](quality/lockfile.cases.ts) to the JavaScript suite. Use Node 24 for direct execution of development TypeScript.
- Setup downloads ShellCheck, shfmt, PSScriptAnalyzer and actionlint into ignored `.tools/`. Review [the version and SHA-256 pins](quality/tools.json) when updating them. Setup verifies each download before extraction.
- `pnpm run lint` runs ESLint, Markdownlint, shell and PowerShell checks, YAML parsing and workflow checks. Run individual checks with `lint:js`, `lint:markdown`, `lint:shell`, `lint:powershell` or `lint:workflows`.
- `pnpm run format:check` checks the Prettier file list in [package.json](package.json). `pnpm run format` writes only those files. Review the diff before adding files to this list.
- `pnpm run validate` checks text, JSON, command inventories, hook mappings, generated files, release metadata and compatibility. Use portable paths in examples and escape invisible characters in test data.
- `node quality/context.mjs` compares generated Codex instructions with the baseline at `a6c1ace`. Add `--details` for per-skill references, agent and script names, hook mappings and guide sizes. These are static references, not measured calls. Discovery uses ECC's estimate of four UTF-8 bytes per token, rounded up per metadata record. Warnings flag estimates above 2,500 tokens or less than a 25% reduction in core reading.
- Keep unconditional standards paths on each **Core reading** line in the new plugin, planner and reviewer instructions. The audit counts full files once per reader. Separate warnings track growth in two fixed sets of skill files for editor tabs and bug fixes. These totals overlap. Conditional sections, live tool output and cache hits require separate measurement.
- Run `node quality/context.mjs --discovery` to check the generated client catalogs before changing a skill name or description. Add a literal search term, as in `node quality/context.mjs --discovery asset`, to [compare the two discovery views](docs/skill-evaluations.md#check-generated-skill-discovery). This checkout-only check runs offline.

## How ECU is laid out

- `skills/`, `agents/`, `hooks/`, `scripts/`: the shared plugin source. Use `${ECU_ROOT}` for plugin-relative paths in skill and agent Markdown. The direct checkout supplies it through SessionStart. Packaging renders Claude’s native variable. Other adapters map either input to the active client’s root. Native hook commands retain their client variables.
- Commit generated Codex metadata in `.codex-plugin/`, `.agents/plugins/` and `hooks/codex-hooks.json`. Managed installs and packaging generate the skills and agents from source. For direct registration, run `pnpm run build:targets` to populate the ignored `.codex-build/` folder.
- [Client folders](docs/client-folders.md) contain setup skills and discovery metadata. Edit the [target list](cli/targets.mjs) or [generator](scripts/lib/targets/checkout.mjs), then run `pnpm run build:targets` and commit the updated discovery files.
- `.antigravity-plugin/plugin.json` and `.antigravity-plugin/hooks.json` are generated from the same definitions as the installed Antigravity plugin. The loader reads [hooks.json](hooks.json) and [assets/icon.png](assets/icon.png) at the repository root. Run `pnpm run build:targets` after editing the [generator](scripts/lib/targets/antigravity.mjs) or source metadata and include the generated changes.
- [The Antigravity installer](scripts/install-antigravity.mjs) converts skills, agents and rules during installation. To check it without changing your profile, use `node scripts/install-antigravity.mjs --out <new-empty-folder>`, then `agy plugin validate <new-empty-folder> --strict`. Keep shared agent tool lists in YAML array form so both clients can read them.

`agy plugin validate .` checks the shared checkout. It can warn about skill names inferred from folders and hook files outside the root. Use the converted folder for strict validation and for running the `/ecu-*` commands.

## What a good change looks like

- **Tests first.** Add or update a test under `tests/` that fails without your change.
- **Small and focused.** Functions stay under 50 code lines and files under 800, the same limits ECU checks in Unreal code.
- **C++ gameplay and shipped modules.** Python is limited to [editor tooling](skills/unreal-standards/references/python.md). [Inspect existing gameplay Blueprints](skills/unreal-standards/references/blueprints.md) read-only. Preserve existing consumers. Use [Blueprint authoring](skills/unreal-standards/references/blueprint-authoring.md) to create one Actor Blueprint or make a single-scope edit to an existing Actor Blueprint. Both require an explicit request, a preview and approval before writing. Exclude migration and new C++ exposure. Follow [UE6 readiness](skills/unreal-standards/references/ue6-readiness.md) for new features.
- **Follow Epic's standard.** Unreal rules go in `skills/unreal-standards/references/`. Mark rules that are ECU's own, rather than Epic's, with "(ECU)".
- **Plain words.** Skills and docs use short sentences and US spelling.
- **No new dependencies** without discussing them first.
- **Programs run by absolute path.** Scripts never run a program found in the project folder.

### Adding a command

1. Add `skills/<name>/SKILL.md`, with a `description` saying when to use it.
2. Refer to other files as `${ECU_ROOT}/...`, and to agents as `ecu:<agent>`. The Codex and Antigravity builds convert these.
3. If the skill has a sentence that only makes sense in Claude Code, add a replacement for each tool in `scripts/lib/targets/overrides.mjs`.
4. Regenerate and test the targets as described in [step 2](#2-make-one-change-and-check-it).
5. Compare the affected [skill scenarios](docs/skill-evaluations.md) and record the clients exercised.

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

Preserve Git checkout installs and test migrations with temporary client homes. Check that updates preserve user edits, project files and local ECU notes. The root package stays private to npm. Maintainers use the [release guide](docs/releases.md) for version preparation and publication.

By contributing, you agree that your work is released under ECU's [MIT license](LICENSE).
