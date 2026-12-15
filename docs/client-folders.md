# Client folders

Run `ecu doctor --offline` to look for the launchers below. A path shows a candidate executable. Verify skill discovery and any enabled hooks in the client. For Unreal MCP, inspect direct tools first. In search mode use `list_toolsets` if needed.

**Unreal project skills.** The [optional project installation](installation.md#unreal-project-skills) uses `<project>/Skills/ECU/` separately from the client folders below. Verify the project Doctor at `Skills/ECU/ecu-doctor/SKILL.md`. Installing it does not select an agent or authorize tool calls.

| Client | Target | Launchers | Scope | Installation | Hooks | Agents |
| --- | --- | --- | --- | --- | --- | --- |
| Claude Code | `claude` | claude | user | [Plugin](../.claude-plugin/plugin.json) | included | included |
| Codex | `codex` | codex | user | [Plugin](../.codex-plugin/plugin.json) | included | optional install |
| Antigravity | `antigravity` | agy | user | [Plugin](../.antigravity-plugin/plugin.json) | included | included |
| Kimi Code | `kimi` | kimi | user, project | Skills + optional bundle | context, edit guard | role guides |
| Grok Build editor / Cursor | `cursor` | cursor, cursor-agent | user, project | Skills + optional hooks | context, edit guard, format | role guides |
| OpenCode | `opencode` | opencode | user, project | Skills + optional hooks | edit guard, format | role guides |
| Gemini CLI | `gemini` | gemini | user, project | Skills + optional bundle | context, edit guard | role guides |
| GitHub Copilot | `copilot` | copilot | user, project | Skills + optional hooks | edit guard | role guides |
| Grok Build terminal | `grok` | grok | user, project | Skills + optional hooks | edit guard | role guides |
| Qwen Code | `qwen` | qwen | user, project | Skills + optional hooks | context, edit guard | role guides |
| Mistral Vibe | `mistral-vibe` | vibe | user, project | Skills + optional hooks | context, edit guard | role guides |
| Zed (shared Agent Skills) | `zed` | zed | user, project | Skills | none | role guides |
| CodeBuddy | `codebuddy` | codebuddy | user, project | Skills + optional bundle | context, edit guard | role guides |
| JoyCode | `joycode` | joycode | user, project | Skills | none | role guides |
| Hermes Agent | `hermes` | hermes | user, project | Skills + optional hooks | context | role guides |
| OpenClaw | `openclaw` | openclaw | user, project | Skills + optional hooks | context | role guides |
| AdaL | `adal` | adal | user, project | Skills | none | role guides |
| Kiro | `kiro` | kiro, kiro-cli | user, project | Skills + optional hooks | format | role guides |
| Qoder | `qoder` | qodercli, qoder | user, project | Skills + optional bundle | context | role guides |
| Trae | `trae` | trae | user, project | Skills | none | role guides |
| DeepSeek Harness | `deepseek` | dsh | user, project | Skills | none | role guides |
| Pi Coding Agent | `pi` | pi | user, project | Skills + optional hooks | context, edit guard, format | role guides |

## Checkout skills

These setup skills work from the ECU checkout. The [installer](installation.md#portable-skills) builds the full skills for your project. [Native hooks](installation.md#native-hooks-and-plugins) require a separate opt-in.

| Client | Target | Checkout skill folder |
| --- | --- | --- |
| AdaL | `adal` | [`.adal/skills/`](../.adal/skills/ecu-setup-adal/SKILL.md) |
| CodeBuddy | `codebuddy` | [`.codebuddy/skills/`](../.codebuddy/skills/ecu-setup-codebuddy/SKILL.md) |
| DeepSeek Harness | `deepseek` | [`.dsh/skills/`](../.dsh/skills/ecu-setup-deepseek/SKILL.md) |
| Gemini CLI | `gemini` | [`.gemini/skills/`](../.gemini/skills/ecu-setup-gemini/SKILL.md) |
| GitHub Copilot | `copilot` | [`.github/skills/`](../.github/skills/ecu-setup-copilot/SKILL.md) |
| Grok Build editor / Cursor | `cursor` | [`.cursor/skills/`](../.cursor/skills/ecu-setup-cursor/SKILL.md) |
| Grok Build terminal | `grok` | [`.grok/skills/`](../.grok/skills/ecu-setup-grok/SKILL.md) |
| Hermes Agent | `hermes` | [`.hermes/skills/`](../.hermes/skills/ecu-setup-hermes/SKILL.md) |
| JoyCode | `joycode` | [`.joycode/skills/`](../.joycode/skills/ecu-setup-joycode/SKILL.md) |
| Kimi Code | `kimi` | [`.kimi-code/skills/`](../.kimi-code/skills/ecu-setup-kimi/SKILL.md) |
| Kiro | `kiro` | [`.kiro/skills/`](../.kiro/skills/ecu-setup-kiro/SKILL.md) |
| Mistral Vibe | `mistral-vibe` | [`.vibe/skills/`](../.vibe/skills/ecu-setup-mistral-vibe/SKILL.md) |
| OpenClaw | `openclaw` | [`.agents/skills/`](../.agents/skills/ecu-checkout/SKILL.md) |
| OpenCode | `opencode` | [`.opencode/skills/`](../.opencode/skills/ecu-setup-opencode/SKILL.md) |
| Pi Coding Agent | `pi` | [`.pi/skills/`](../.pi/skills/ecu-setup-pi/SKILL.md) |
| Qoder | `qoder` | [`.qoder/skills/`](../.qoder/skills/ecu-setup-qoder/SKILL.md) |
| Qwen Code | `qwen` | [`.qwen/skills/`](../.qwen/skills/ecu-setup-qwen/SKILL.md) |
| Trae | `trae` | [`.trae/skills/`](../.trae/skills/ecu-setup-trae/SKILL.md) |
| Zed (shared Agent Skills) | `zed` | [`.agents/skills/`](../.agents/skills/ecu-checkout/SKILL.md) |

Kimi, CodeBuddy and Qoder also have setup manifests in [`.kimi-code/`](../.kimi-code/kimi.plugin.json), [`.codebuddy/`](../.codebuddy/.codebuddy-plugin/plugin.json) and [`.qoder-plugin/`](../.qoder-plugin/plugin.json).

<!-- Generated by scripts/build-targets.mjs -->
