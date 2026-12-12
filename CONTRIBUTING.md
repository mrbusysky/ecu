# Contributing to ECU

Thanks for helping. ECU is a plugin that helps AI agents write Unreal Engine 5.9 C++ the way Epic does, in Claude Code, Codex and Antigravity.

## Before you start

- **Bugs and ideas:** open an issue with the forms provided. For bugs, include the `doctor` output.
- **Security problems:** report them privately, as [SECURITY.md](SECURITY.md) says.
- **Bigger changes:** open an issue first, so we can agree on the approach before you write it.

## Set up

You need Node.js 22 or later. ECU has no npm dependencies.

```powershell
git clone https://github.com/mrbusysky/ecu.git
cd ecu
npm test
```

## How ECU is laid out

- `skills/`, `agents/`, `hooks/`, `scripts/`: the Claude Code plugin. **This is the source.** Edit here.
- `.codex-plugin/`, `.agents/plugins/`, `.codex-build/`, `hooks/codex-hooks.json`: the Codex files, **generated** from the source. Never edit them by hand.
- `scripts/install-antigravity.mjs`: converts the source into the Antigravity plugin when a user installs it.

After changing a skill, agent or rule, run:

```powershell
npm run build:targets
```

Commit the regenerated Codex files with your change. A test fails if they're out of date.

## What a good change looks like

- **Tests first.** Add or update a test under `tests/` that fails without your change.
- **Small and focused.** Functions stay under 50 code lines and files under 800, the same limits ECU checks in Unreal code.
- **C++ only.** ECU doesn't add Blueprint workflows; see `skills/unreal-standards/references/ue6-readiness.md`.
- **Follow Epic's standard.** Unreal rules go in `skills/unreal-standards/references/`. Mark rules that are ECU's own, rather than Epic's, with "(ECU)".
- **Plain words.** Skills and docs use short sentences and US spelling.
- **No new dependencies** without discussing them first.
- **Programs run by absolute path.** Scripts never run a program found in the project folder.

### Adding a command

1. Add `skills/<name>/SKILL.md`, with a `description` saying when to use it.
2. Refer to other files as `${CLAUDE_PLUGIN_ROOT}/...`, and to agents as `ecu:<agent>`. The Codex and Antigravity builds convert these.
3. If the skill has a sentence that only makes sense in Claude Code, add a replacement for each tool in `scripts/lib/targets/overrides.mjs`.
4. Run `npm run build:targets` and `npm test`.

### Adding a hook

Hooks must work in all three tools. Read the input with `readEvent()`, and answer with the `reply*()` functions in `hooks/scripts/lib/harness.mjs`. Add tests for Claude Code, Codex and Antigravity input.

## Pull requests

- Use conventional commit messages: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- Fill in the pull request checklist, and add a line to `CHANGELOG.md`.
- CI runs the tests on Windows and Linux. It must pass before a merge.

By contributing, you agree that your work is released under ECU's [MIT license](LICENSE).
