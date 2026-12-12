# Security policy

ECU's hooks run on supported client events, including edits made through the client's file tools. Its scripts can launch Unreal build tools and the editor. The managed CLI can install files, register clients and query npm. Review the source and the proposed actions before enabling integrations.

## Supported versions

| Version | Supported |
| --- | --- |
| 0.2.x | Current release series. See the [latest GitHub release](https://github.com/mrbusysky/ecu/releases/latest). |
| 0.1.x | Supported. Include the exact version when reporting an issue. |
| Older | ❌ Please update first |

## Reporting a problem

**Don't open a public issue.** Report it privately through GitHub: [Report a vulnerability](https://github.com/mrbusysky/ecu/security/advisories/new).

Please include:

- what an attacker could do, and what they need first (for example, a downloaded project or a crafted asset);
- the steps to reproduce it;
- your ECU version, installation method, agent tool (Claude Code, Codex or Antigravity) and OS.

Remove credentials, private project details and personal paths from logs or screenshots before sharing them.

ECU is maintained by one person. You'll get a reply within 7 days. Fixes for confirmed problems ship as a new release, with credit in the changelog if you want it.

## What's in scope

- The installer and update commands in `cli/`, installation wrappers and release archives.
- The hooks (`hooks/scripts/`), and anything that lets them be bypassed or tricked into running something else.
- The helper scripts (`scripts/`): running programs, writing files, paths.
- How ECU contacts the Unreal MCP server.
- Text in skills or rules that could lead an agent to do something unsafe.

Out of scope: bugs in Unreal Engine, its MCP server, or the agent tools themselves. Report those to Epic, Anthropic, OpenAI or Google.
