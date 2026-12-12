# Security policy

ECU runs code on your machine: its hooks run on every file edit and when the agent finishes, its scripts start the Unreal build tools and the editor, and it talks to the editor's MCP server. Security reports are taken seriously.

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | ✅ |
| Older | ❌ Please update first |

## Reporting a problem

**Don't open a public issue.** Report it privately through GitHub: [Report a vulnerability](https://github.com/mrbusysky/ecu/security/advisories/new).

Please include:

- what an attacker could do, and what they need first (for example, a downloaded project or a crafted asset);
- the steps to reproduce it;
- your ECU version, agent tool (Claude Code, Codex or Antigravity) and OS.

ECU is maintained by one person. You'll get a reply within 7 days. Fixes for confirmed problems ship as a new release, with credit in the changelog if you want it.

## What's in scope

- The hooks (`hooks/scripts/`), and anything that lets them be bypassed or tricked into running something else.
- The helper scripts (`scripts/`): running programs, writing files, paths.
- How ECU contacts the Unreal MCP server.
- Text in skills or rules that could lead an agent to do something unsafe.

Out of scope: bugs in Unreal Engine, its MCP server, or the agent tools themselves. Report those to Epic, Anthropic, OpenAI or Google.
