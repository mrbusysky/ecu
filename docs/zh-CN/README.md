<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="适用于 Unreal Engine 的 ECU · C++ 开发、蓝图（Blueprint）只读检查以及经批准的 Actor 蓝图创建和编辑" />
</h1>

<p align="center" lang="zh-CN"><strong>与 AI 编程智能体一起规划、构建、测试和审查 Unreal Engine 5.9 插件与游戏逻辑。ECU 以 C++ 开发为主，默认以只读方式诊断现有游戏逻辑蓝图（Blueprint）。如需对现有 Actor 蓝图执行单作用域编辑或创建一个 Actor 蓝图，须单独明确提出请求，预览并批准相应操作。ECU 支持 22 种客户端。</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <strong lang="zh-CN">简体中文</strong> ·
  <a href="../zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <a href="../ja-JP/README.md" lang="ja-JP">日本語</a> ·
  <a href="../vi-VN/README.md" lang="vi-VN">Tiếng&nbsp;Việt</a> ·
  <a href="../ar/README.md" lang="ar">العربية</a> ·
  <a href="../bn/README.md" lang="bn">বাংলা</a> ·
  <a href="../ko-KR/README.md" lang="ko-KR">한국어</a> ·
  <a href="../th/README.md" lang="th">ไทย</a><br />
  <a href="../de-DE/README.md" lang="de-DE">Deutsch</a> ·
  <a href="../es/README.md" lang="es">Español</a> ·
  <a href="../fr-FR/README.md" lang="fr-FR">Français</a> ·
  <a href="../it-IT/README.md" lang="it-IT">Italiano</a> ·
  <a href="../pl/README.md" lang="pl">Polski</a> ·
  <a href="../pt-BR/README.md" lang="pt-BR">Português&nbsp;(Brasil)</a> ·
  <a href="../ru/README.md" lang="ru">Русский</a> ·
  <a href="../tr/README.md" lang="tr">Türkçe</a> ·
  <a href="../uk-UA/README.md" lang="uk-UA">Українська</a>
</p>

<p align="center">
  <a href="https://discord.gg/p5sjzMGJkx"><img src="https://img.shields.io/badge/Discord-ECU-5865F2?logo=discord&amp;logoColor=white" alt="Discord" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/v/@mrbusysky/ecu" alt="ECU · npm" /></a>
  <a href="https://www.npmjs.com/package/@mrbusysky/ecu"><img src="https://img.shields.io/npm/dw/@mrbusysky/ecu?label=ECU&amp;logo=npm" alt="npm · ECU / 7d" /></a>
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="赞助 ECU" /></a>
</p>

<a name="start"></a>

## 快速开始

请使用 Node.js 22 或更高版本和 npm。要编译 C++，请根据所用的 Windows、macOS 或 Linux 系统安装与 Unreal Engine 版本匹配的工具链。无需打开编辑器即可预览安装方案。

```sh
npx @mrbusysky/ecu@latest setup
```

选择客户端，核对安装路径后再确认。按照安装程序输出的步骤完成注册，重启客户端，然后检查版本和报告的问题。

```sh
npx @mrbusysky/ecu@latest status --offline
```

[英文参考文档](../../README.md) · [安装指南](../installation.md) · [兼容性](../../COMPATIBILITY.md) · [故障排查指南](../troubleshooting.md)

<a name="support"></a>

## 合作伙伴与赞助

赞助经费用于在实际的 Unreal 项目中测试兼容性。如果你想提供示例项目或参与测试，请在 Discord 上告诉我们你使用的平台、引擎版本和客户端。

[赞助 ECU](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[支持的客户端](#clients) · [安装与更新](#installation) · [编辑器与 Unreal MCP](#mcp) · [创建第一个插件](#first-plugin) · [工作流](#workflows) · [构建项目或插件](#build) · [智能体与 Unreal 开发规范](#agents) · [钩子与安全](#hooks) · [设置与工具](#settings) · [故障排查](#troubleshooting) · [常见问题](#faq) · [参与贡献与获取帮助](#contribute)

<a name="clients"></a>

## 支持的客户端

| 集成方式 | 客户端及目标 ID |
| --- | --- |
| 托管插件 | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| 可选扩展包 | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| 可选钩子 | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| 仅安装技能 | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

每个客户端只选一种安装方式。安装向导会替换已选的客户端列表。如果想保留现有客户端并为当前项目添加 Cursor 和 OpenCode，请先在项目根目录运行以下命令预览更改。

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

核对无误后再去掉 `--dry-run`。要为当前用户的所有项目安装，请省略 `--project .`。`--target all` 选择三个托管插件，`--target portable` 选择全部 19 个可移植技能目标。仅在受信任的项目中为支持原生集成的客户端启用 `--native`。三个托管插件按用户安装，其余客户端可按用户或按项目安装技能。

<a name="installation"></a>

## 安装与更新

如果从本地仓库进行托管安装，请将仓库保存在固定位置。执行最后一条命令前先检查预览结果。

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

如果从发布页下载压缩包，请先对照 `SHA256SUMS` 检查文件的哈希值。手动注册时使用 `ecu-local`，托管安装使用 `ecu-managed`。请按所用客户端的说明操作。

默认不自动检查更新。请先预览更新，备份本地修改，再按提示刷新客户端。如果仍然看到旧版技能，请检查是否重复安装。

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [可移植技能](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

在 ECU 根目录中预览要安装到 `Skills/ECU/` 的 [Unreal 项目技能](../installation.md#unreal-project-skills)。确认路径后再移除 `--dry-run`。项目技能与客户端安装分开管理。

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## 编辑器与 Unreal MCP

在编辑器中启用 Unreal MCP 和所需的工具集。All Toolsets 为可选项。在 Unreal Assistant 中选择已更新至最新版的客户端，面板会自动将其连接到编辑器。Unreal MCP 不进行身份验证，请仅允许本机通过 127.0.0.1 访问。只有主会话可以调用 MCP，每次只发出一个请求，连接有效时复用工具列表。

优先使用可以直接调用的工具。在搜索模式下，仅在需要时调用 `list_toolsets`。即使没有显示这个工具，编辑器也可能仍在运行。

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

如果使用终端，请先为每个项目配置一次连接，然后从包含 `.uproject` 文件的目录启动智能体。Claude Code 和 Codex 用户可在编辑器控制台运行各自对应的配置命令。

| 客户端 | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

仅当 `.codex/config.toml` 不存在时，才会为 Codex 创建该文件。请保留已有设置。使用 Antigravity 时，请在原始配置的 `mcpServers` 下添加以下条目。

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### 检查配置

| 客户端 | 诊断 | 规划 |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| 可移植技能 | `ecu-doctor` | `ecu-plan` |

使用可移植技能时，直接告诉客户端要运行的技能名称。诊断会检查项目、引擎、工具链和 MCP。在 Codex 中，请用 `/hooks` 查看钩子内容，确认可信后再允许其运行，并用 `$ecu:install-agents` 安装智能体。Claude Code 用户可运行 `/ecu:install-rules` 安装规则。

<a name="first-plugin"></a>

## 创建第一个插件

**示例请求**

> `/ecu:new-editor-plugin OrbitCheck` 在“工具”菜单中添加一个选项，列出没有任何材质使用的纹理。请先列出你打算修改的文件和要执行的测试，等我批准后再动手。

检查模块结构、依赖关系和命名冲突。方案获批后，先编写一个能暴露功能缺失的自动化测试，确认测试失败后再实现功能。检查插件是否成功加载、菜单是否正常工作以及测试是否通过。提交前审查改动。

<a name="workflows"></a>

## 工作流

以下 42 个工作流使用 Claude Code 的命令格式。请将 `/ecu:` 替换为所用客户端的前缀。Codex 使用 `$ecu:`，Antigravity 使用 `/ecu-`，可移植技能使用 `ecu-`。构建、游戏打包和材质检查命令需要显式调用。

| 命令 | 用途 |
| --- | --- |
| `/ecu:doctor [folder]` | 检查 Node.js、项目、引擎、工具链、Unreal MCP、clang-format 和 .gitignore，并给出修复建议。 |
| `/ecu:plan <what>` | 核对需求和项目结构，规划模块与测试，保存方案并等待你确认。 |
| `/ecu:new-editor-plugin <Name> [what]` | 预览编辑器插件、运行时插件或混合插件的结构，再创建、编译、测试和审查插件。 |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | 预览并添加 Editor 或 Runtime 模块，同步更新插件描述文件。 |
| `/ecu:add-menu-button <where> <label>` | 向工具菜单、工具栏或内容浏览器的上下文菜单添加入口。 |
| `/ecu:add-editor-tab <Name>` | 用 Slate 创建可停靠的选项卡，并添加打开该选项卡的菜单项。 |
| `/ecu:add-details-customization <Type>` | 先判断 UPROPERTY 元数据是否够用，再按需定制细节面板。 |
| `/ecu:add-settings-page <what>` | 在 Editor Preferences 中添加个人偏好设置，或在 Project Settings 中添加团队共享的默认值。 |
| `/ecu:add-asset-type <Name>` | 创建自定义资产类、资产定义和工厂，并指定命名前缀。 |
| `/ecu:add-commandlet <Name>` | 创建无需图形界面的批处理任务，默认只预览。 |
| `/ecu:add-mcp-toolset <what>` | 通过 Unreal MCP 向智能体提供插件功能。 |
| `/ecu:add-replicated-feature <what>` | 添加复制属性、服务器 RPC 或可复制组件。在服务器端验证每个客户端请求，并进行多人测试。 |
| `/ecu:add-online-service <feature> [service]` | 通过在线子系统接入登录、会话、好友、成就、排行榜或云存档。添加服务前先征得同意。 |
| `/ecu:add-dedicated-server [platform]` | 检查是否支持服务器构建，规划 Server 目标，并隔离 Windows 和 Linux 的服务器代码。 |
| `/ecu:add-backend-service <feature> [provider]` | 明确持久化数据的归属，比较服务方案，隔离供应商接口并规划离线测试。 |
| `/ecu:editor-script <task> [folder]` | 预览仅在编辑器中运行的 Python 批处理脚本，检查冲突，并验证获批的更改。 |
| `/ecu:blueprint [object-path] <question>` | 默认以只读方式跟踪现有蓝图的执行路径与数据流。经单独明确请求、预览和批准后，可对现有 Actor 蓝图执行单作用域编辑，或在已检查的文件夹中创建一个 Actor 蓝图。创建时原样使用已批准且以 `BP_` 开头的名称，不会覆盖现有资产。 |
| `/ecu:review-blueprint-creation <question>` | 根据提供的记录检查 Actor 蓝图的名称、目标位置和保存条件。 |
| `/ecu:trace-blueprint-branches <question>` | 根据提供的记录追踪蓝图分支并比较各实例的值。 |
| `/ecu:review-blueprint-undo-redo <question>` | 仅根据提供的记录检查编译前后蓝图的撤销和重做结果，不更改编辑器状态。 |
| `/ecu:diagnose-missing-assets [asset path] <question>` | 从源引用追踪到运行时的使用位置，诊断资源缺失或加载错误的原因，不修改项目。 |
| `/ecu:review-game-features <question>` | 仅根据提供的记录检查可选 Game Feature 插件的依赖关系以及组件的添加与清理情况，不更改项目。 |
| `/ecu:review-level-switches <question>` | 比较编辑器中的当前值与已保存的值，指出切换、重新加载或新建关卡时可能丢失的未保存更改。不会改变编辑器状态。 |
| `/ecu:trace-ability <question>` | 根据现有记录排查 GAS 中的技能授予、激活、资源消耗、冷却和客户端预测问题，不激活技能或更改游戏状态。 |
| `/ecu:trace-mass-smart-objects <question>` | 仅根据提供的记录检查 Mass Entity 处理器执行的数据更新、从 Mass 到 Actor 的数据同步以及 Smart Object 槽位的预留情况，不更改项目。 |
| `/ecu:trace-pcg <question>` | 仅根据你提供的记录，排查 Unreal PCG 图在各个单元格中输出缺失、结果不一致或生成缓慢的问题。不重新生成内容。 |
| `/ecu:check-generated-layout <question>` | 仅根据你提供的记录，分别检查生成的关卡布局能否复现，以及能否到达所有必需的出口。不重新运行生成器。 |
| `/ecu:trace-animation <question>` | 仅根据你提供的图表或姿势记录，排查动画蒙太奇播放时目标骨骼仍不动的原因。不查询编辑器，也不从中导出图表。 |
| `/ecu:inspect-material-shaders <question>` | 仅根据你提供的记录，追踪网格体绑定的材质、参数覆盖值和材质图中的连接。区分着色器统计数据与实测的 GPU 耗时。不更改编辑器状态或未保存的预览。 |
| `/ecu:trace-gameplay-ui <question>` | 排查 UMG、Slate 和 CommonUI 中的焦点、输入路由、回调重复执行和数值显示错误等问题，不更改游戏或编辑器的状态。 |
| `/ecu:fab <question>` | 搜索 Fab 商品、卖家和个人库中的资源，比较不同许可证的价格和资源兼容性，并根据现有记录说明导入状态，无需下载文件。明确要求导入指定内容时，ECU 会先展示导入选项，经你确认后才开始下载。 |
| `/ecu:fix-crash <symptom or report>` | 核对崩溃报告与构建版本，复现问题，并验证针对性修复。 |
| `/ecu:profile <scenario and metric>` | 用相同条件重复测量并比较结果，标出证据不足的结论。 |
| `/ecu:upgrade-engine <current> to <target>` | 先以只读方式评估兼容性、目标构建和回退方案。 |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | 选择项目和目标。直接构建或生成启动脚本，也可从独立副本打包插件。 |
| `/ecu:validate-content <scope>` | 用现有 C++ 验证器检查指定资产，找出尚未覆盖的情况。 |
| `/ecu:package-game Win64 Development [--smoke <map>]` | 将游戏打包到新的归档目录，还可检查启动地图。 |
| `/ecu:test [filter]` | 在编辑器中或以无界面模式运行自动化测试，逐项报告结果。无界面模式还可核对预期测试清单。 |
| `/ecu:review [base or files]` | 独立审查改动并按严重程度分级，反复修复和复查，直到没有 CRITICAL 或 HIGH 级问题。 |
| `/ecu:fix-bug <what goes wrong>` | 先用失败的测试复现缺陷，再用最小的改动修复并验证。 |
| `/ecu:refactor <what>` | 在保持行为不变的前提下分步重构，每步都要测试。重命名时使用 CoreRedirects。 |
| `/ecu:refactor-clean [scope]` | 找出无用代码和遗留文件，列出依据，只删除你批准的内容。 |

<a name="build"></a>

## 构建项目或插件

修改函数体时，部分改动可以通过 Live Coding 生效。更改头文件、反射声明、`Build.cs` 或 `.uplugin`，以及新增模块或插件时，请关闭编辑器后再构建。编译更新后的插件前，先保存描述文件中的 `Version` 和 `VersionName`，并核对插件面板显示的版本。

关闭编辑器会结束面板中的会话。请先保存工作，核对构建目标，手动关闭编辑器，然后运行准备好的启动脚本。重新打开项目并验证结果。仅生成启动脚本不会触发编译。

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

从终端操作时，关闭编辑器前需要你确认。如需在构建后保持编辑器关闭，请使用 `--no-reopen`。请将示例中的目标和路径换成项目的实际值。

| 用途 | 命令 |
| --- | --- |
| 仅重新生成 IDE 项目文件，不编译 | `/ecu:build --mode regenerate` |
| 重新生成项目文件并编译 | `/ecu:build --target PilotEditor --mode regenerate-build` |

### 首次启动编辑器后检查已有构建

请在 ECU 仓库根目录运行以下命令，沿用原来的构建选项。状态检查不会启动构建，也不会写入 `Saved/ECU/`。如果结果为 `stale`，请先查看差异，再决定是否进行增量构建。

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### 打包

默认情况下，插件包包含源代码。第二条命令为当前桌面平台生成预编译插件。请使用同一引擎构建版本，在新建项目中测试。保留完整的插件包，包括存放公共头文件和模块规则的 `Source/`，以及存放链接器输入文件的 `Intermediate/`。

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

游戏需要单独打包。请把示例中的地图路径替换为你的启动地图路径。

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## 智能体与 Unreal 开发规范

| ECU | 用途 |
| --- | --- |
| `ecu:ue-planner` | 设计模块、划分职责并规划测试 |
| `ecu:ue-test-writer` | 在实现功能前编写自动化测试 |
| `ecu:ue-build-resolver` | 以最小的改动解决构建错误 |
| `ecu:ue-cpp-reviewer` | 独立审查 C++ 代码，不修改文件 |

使用可移植技能的客户端会获得各个角色的操作指南。共享技能 `unreal-standards` 和 `unreal-mcp` 分别介绍开发规范与编辑器集成。游戏逻辑使用 C++ 编写，Python 仅用于编辑器内的任务。重命名符号时请保留已有的蓝图引用。运行时模块不能依赖编辑器模块。请在各模块的 Build.cs 中声明依赖，并在关闭模块时撤销启动阶段的注册。

<a name="hooks"></a>

## 钩子与安全

受信任的钩子会检查会话上下文，保护生成文件和引擎目录，并可用 `clang-format` 格式化 C++ 代码。可移植技能默认不安装钩子。启用原生集成前请检查其内容。

请先备份。在 Windows x64 上恢复单个含源码的插件时，请核对恢复预览，确保范围仅限该插件。清理整个构建目标可能会影响其他模块。切勿为图方便直接删除项目的 `Binaries`、`Intermediate` 或 `Saved` 目录。

[可选钩子](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## 设置与工具

| ECU | 用途 |
| --- | --- |
| `UE_ENGINE_DIR` | 包含 `Engine/` 的引擎根目录 |
| `ECU_IN_EDITOR=1` / `0` | 手动指定是否在编辑器内运行，覆盖自动检测结果 |
| `ECU_OFFLINE=1` | 禁用远程更新检查 |

在仓库根目录先预览构建，再生成启动脚本。要创建插件骨架、检查版本、分析模块或运行无界面测试，请查阅脚本列表。

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[脚本列表](../../README.md#helper-scripts) · [兼容性](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## 故障排查

找不到技能时，请检查安装范围，重启客户端，并确认钩子是否已获信任。如果无法连接 MCP 服务器，请检查编辑器、插件和连接配置，重启后重新连接。如果面板正在等待批准，请先核对具体操作再重试。

[故障排查指南](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## 常见问题

**ECU 会创建蓝图吗？**

可以。`/ecu:blueprint` 默认以只读方式检查现有蓝图。如需创建一个 Actor 蓝图或对现有 Actor 蓝图执行单作用域编辑，须单独明确提出请求，预览并批准相应操作。创建前，ECU 会确认项目内容目录下的目标子文件夹已存在、可写，且名称未被占用。ECU 会原样使用已批准且以 `BP_` 开头的名称，不会覆盖现有资产。ECU 默认使用 C++ 编写游戏逻辑，保留已有蓝图引用，不向蓝图开放新的 C++ 接口。

**Grok Build 应该选择哪个目标？**

Grok Build 编辑器或 Cursor 使用 `cursor`，Grok Build 终端使用 `grok`。

**构建结果保存在哪里？**

请保留 `Saved/ECU/BuildResult.json`，直到下一次会话完成对构建输入和输出的验证。默认的构建预览不会生成结果文件或启动脚本。

<a name="contribute"></a>

## 参与贡献与获取帮助

请向 `dev` 分支提交翻译修正，保持命令和标识符不变，并说明用哪个客户端测试了哪些步骤。分享报告前请隐去私人路径和项目数据。安全问题请通过私密渠道报告。

[参与贡献](../../CONTRIBUTING.md#your-first-pull-request) · [报告安全漏洞](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

本项目独立开发，采用 MIT 许可证，与 Epic Games 或 Anthropic 无隶属关系。 [MIT](../../LICENSE)
