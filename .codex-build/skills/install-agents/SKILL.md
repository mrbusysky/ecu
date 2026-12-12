---
name: install-agents
description: "Add ECU's Unreal agents (planner, C++ reviewer, build fixer, test writer) to this project or the user's Codex agents. Use once per project, or after updating ECU."
---

# Install ECU agents

Codex plugins can't include custom agents, so this adds ECU's agents (`ue_build_resolver`, `ue_cpp_reviewer`, `ue_planner`, `ue_test_writer`) to a project.

1. Dry run: `node "<ecu>/scripts/install-codex-agents.mjs" --project "<projectDir>" --dry-run`. Show the user the files it would write.
2. Ask whether to add them to this project (`.codex/agents/`, can be committed for the team) or for the user only (`--user`, in `~/.codex/agents/`).
3. Run it without `--dry-run`. It refuses to overwrite changed agent files; re-run with `--force` only if the user agrees.
4. Tell the user to start a new Codex session so the agents load.

The agent files hold the ECU plugin folder's full path. Run this again after moving or updating ECU.