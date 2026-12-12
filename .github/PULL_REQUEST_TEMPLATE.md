## What this changes

<!-- One or two sentences. Link the issue if there is one. -->

## Checklist

- [ ] The title follows Conventional Commits. I ran `pnpm run verify` or listed any checks I could not run.
- [ ] I ran `pnpm run build:targets` after changing skills, agents or rules, and committed the regenerated Codex files.
- [ ] New behavior has a test.
- [ ] `CHANGELOG.md` has a line for this change.
- [ ] Files and functions stay within ECU's size limits (800 and 50 code lines).
- [ ] Any new development dependency is explained and the frozen pnpm install passes.

## Distribution

- [ ] For changes to packaging or installation, I tested the archive with `pnpm run release:pack` and `pnpm run release:test`, or explained what remains untested.
- [ ] I checked that user edits, project files and local ECU notes are preserved.

## Tested with

<!-- Which tools (Claude Code, Codex, Antigravity), and which Unreal Engine version and OS, if you tried it on a real project. -->
