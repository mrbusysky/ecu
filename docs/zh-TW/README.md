<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="適用於 Unreal Engine 的 ECU · C++ 開發、藍圖（Blueprint）唯讀檢查，以及經核准的 Actor 藍圖建立與編輯" />
</h1>

<p align="center" lang="zh-TW"><strong>與 AI 程式設計代理程式一起規劃、建置、測試及審查 Unreal Engine 5.9 的外掛程式與遊戲邏輯。ECU 以 C++ 開發為主，預設以唯讀方式診斷現有遊戲邏輯藍圖（Blueprint）。若要編輯現有 Actor 藍圖中的單一範圍或建立一個 Actor 藍圖，須個別明確提出要求，預覽並核准該項操作。ECU 支援 22 種用戶端。</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="../zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <strong lang="zh-TW">繁體中文</strong> ·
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
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="贊助 ECU" /></a>
</p>

<a name="start"></a>

## 快速開始

請使用 Node.js 22 以上版本與 npm。若要編譯 C++，請依照使用的 Windows、macOS 或 Linux 平台安裝符合 Unreal Engine 版本的工具鏈。不必開啟編輯器就能預覽安裝內容。

```sh
npx @mrbusysky/ecu@latest setup
```

選取用戶端，核對安裝路徑後再確認。依照安裝程式顯示的步驟完成註冊，重新啟動用戶端，然後檢查版本與回報的問題。

```sh
npx @mrbusysky/ecu@latest status --offline
```

[英文參考文件](../../README.md) · [安裝指南](../installation.md) · [相容性](../../COMPATIBILITY.md) · [疑難排解指南](../troubleshooting.md)

<a name="support"></a>

## 合作夥伴與贊助

贊助款項用於在實際的 Unreal 專案中測試相容性。如果你想分享範例專案或協助測試，請在 Discord 上告訴我們你使用的平台、引擎版本及用戶端。

[贊助 ECU](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[支援的用戶端](#clients) · [安裝與更新](#installation) · [編輯器與 Unreal MCP](#mcp) · [建立第一個外掛程式](#first-plugin) · [工作流程](#workflows) · [建置專案或外掛程式](#build) · [代理程式與 Unreal 開發規範](#agents) · [掛鉤與安全性](#hooks) · [設定與工具](#settings) · [疑難排解](#troubleshooting) · [常見問題](#faq) · [參與貢獻與取得支援](#contribute)

<a name="clients"></a>

## 支援的用戶端

| 整合方式 | 用戶端與目標 ID |
| --- | --- |
| 由 ECU 管理的外掛程式 | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| 選用的擴充套件 | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| 選用的掛鉤 | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| 僅安裝技能 | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

每個用戶端只選一種安裝方式。安裝精靈會取代目前選取的用戶端清單。若要保留現有的用戶端，並為目前的專案新增 Cursor 和 OpenCode，請先在專案根目錄執行以下指令來預覽變更。

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

確認內容後再移除 `--dry-run`。若要為目前使用者的所有專案安裝，請省略 `--project .`。`--target all` 會選取三個由 ECU 管理的外掛程式，`--target portable` 則選取全部 19 個可攜式技能的安裝目標。只在信任的專案中為支援原生整合的用戶端啟用 `--native`。三個外掛程式皆安裝於使用者帳戶，其餘用戶端則可選擇依使用者或專案安裝技能。

<a name="installation"></a>

## 安裝與更新

若要從本機儲存庫進行受管理的安裝，請將儲存庫放在固定位置。執行最後一行指令前，請先檢查預覽結果。

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

若從發行頁面下載壓縮檔，請先比對 `SHA256SUMS` 中的雜湊值。手動註冊時請使用 `ecu-local`，由 ECU 管理安裝時則使用 `ecu-managed`。請依用戶端的說明操作。

預設不會自動檢查更新。請先預覽更新並備份本機修改，再依指示重新整理用戶端。若仍看到舊版技能，請檢查是否重複安裝。

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [可攜式技能](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

在 ECU 根目錄預覽要安裝到 `Skills/ECU/` 的 [Unreal 專案技能](../installation.md#unreal-project-skills)。確認路徑後再移除 `--dry-run`。專案技能與用戶端安裝分開管理。

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## 編輯器與 Unreal MCP

在編輯器中啟用 Unreal MCP 和所需的工具集。All Toolsets 為選用項目。在 Unreal Assistant 中選取已更新至最新版的用戶端，面板會自動將用戶端連線至編輯器。Unreal MCP 沒有身分驗證機制，請僅允許本機透過 127.0.0.1 存取。只有主工作階段能呼叫 MCP，每次只送出一個請求，連線有效期間可沿用已取得的工具清單。

優先使用可直接呼叫的工具。在搜尋模式下，僅在需要時呼叫 `list_toolsets`。即使未顯示這個工具，編輯器也可能仍在執行。

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

若使用終端機，請先為每個專案設定一次連線，再從包含 `.uproject` 檔案的資料夾啟動代理程式。使用 Claude Code 或 Codex 時，請在編輯器主控台執行對應的設定指令。

| 用戶端 | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

只有在 `.codex/config.toml` 不存在時，才會為 Codex 建立該檔案。請保留現有設定。若使用 Antigravity，請在原始設定的 `mcpServers` 下加入以下項目。

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### 檢查設定

| 用戶端 | 診斷 | 規劃 |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| 可攜式技能 | `ecu-doctor` | `ecu-plan` |

使用可攜式技能時，請直接告訴用戶端要執行的技能名稱。診斷會檢查專案、引擎、工具鏈及 MCP。使用 Codex 時，請透過 `/hooks` 檢視掛鉤，只允許信任的掛鉤執行，再用 `$ecu:install-agents` 安裝代理程式。Claude Code 可透過 `/ecu:install-rules` 安裝規則。

<a name="first-plugin"></a>

## 建立第一個外掛程式

**請求範例**

> `/ecu:new-editor-plugin OrbitCheck` 在「工具」選單中新增一個項目，用來列出沒有任何材質使用的貼圖。請先列出預計修改的檔案和要執行的測試，等我核准後再編輯。

檢查模組架構、相依關係及命名衝突。計畫核准後，先撰寫一項能呈現功能缺失的自動化測試，確認測試失敗後再實作功能。確認外掛程式成功載入、選單運作正常且測試通過。提交前請檢閱變更。

<a name="workflows"></a>

## 工作流程

以下 42 個工作流程採用 Claude Code 的指令格式。請依照使用的用戶端替換 `/ecu:` 前綴。Codex 使用 `$ecu:`，Antigravity 使用 `/ecu-`，可攜式技能使用 `ecu-`。建置、遊戲封裝與材質檢查指令都需要明確呼叫。

| 指令 | 用途 |
| --- | --- |
| `/ecu:doctor [folder]` | 檢查 Node.js、專案、引擎、工具鏈、Unreal MCP、clang-format 和 .gitignore，並提供修正建議。 |
| `/ecu:plan <what>` | 釐清需求並檢視專案，規劃模組與測試，儲存計畫後等待你確認。 |
| `/ecu:new-editor-plugin <Name> [what]` | 預覽編輯器、執行階段或混合式外掛程式的架構，再建立、編譯、測試並審查外掛程式。 |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | 預覽並新增 Editor 或 Runtime 模組，同步更新外掛程式描述檔。 |
| `/ecu:add-menu-button <where> <label>` | 在工具選單、工具列或內容瀏覽器的快顯選單中新增項目。 |
| `/ecu:add-editor-tab <Name>` | 使用 Slate 建立可停駐的分頁，並加入開啟該分頁的選單項目。 |
| `/ecu:add-details-customization <Type>` | 先確認 UPROPERTY 中繼資料能否滿足需求，再視需要自訂詳細資料面板。 |
| `/ecu:add-settings-page <what>` | 在 Editor Preferences 中新增個人偏好設定，或在 Project Settings 中新增團隊共用的預設值。 |
| `/ecu:add-asset-type <Name>` | 建立自訂資產類別、資產定義與工廠，並指定命名前綴。 |
| `/ecu:add-commandlet <Name>` | 建立不需要圖形介面的批次作業，預設僅預覽。 |
| `/ecu:add-mcp-toolset <what>` | 讓代理程式透過 Unreal MCP 呼叫外掛程式的功能。 |
| `/ecu:add-replicated-feature <what>` | 新增複寫屬性、伺服器 RPC 或可複寫的元件。在伺服器端驗證每一筆用戶端請求，並進行多人測試。 |
| `/ecu:add-online-service <feature> [service]` | 透過線上子系統整合登入、工作階段、好友、成就、排行榜或雲端存檔。加入服務前會先徵得同意。 |
| `/ecu:add-dedicated-server [platform]` | 確認能否建置伺服器，規劃 Server 目標，並分離 Windows 和 Linux 的伺服器程式碼。 |
| `/ecu:add-backend-service <feature> [provider]` | 釐清持久性資料的管理權責，比較服務方案，隔離供應商介面，並規劃離線測試。 |
| `/ecu:editor-script <task> [folder]` | 預覽僅在編輯器中執行的 Python 批次作業，檢查衝突，並驗證已核准的變更。 |
| `/ecu:blueprint [object-path] <question>` | 預設以唯讀方式追蹤現有藍圖的執行路徑與資料流。經個別明確要求、預覽及核准後，可對現有 Actor 藍圖執行單一範圍編輯，或在已檢查的資料夾中建立一個 Actor 藍圖。建立時原樣使用已核准且以 `BP_` 開頭的名稱，不會覆寫現有資產。 |
| `/ecu:review-blueprint-creation <question>` | 根據提供的紀錄檢查 Actor 藍圖的名稱、目標位置與儲存條件。 |
| `/ecu:trace-blueprint-branches <question>` | 根據提供的紀錄追蹤藍圖分支並比較各實例的值。 |
| `/ecu:review-blueprint-undo-redo <question>` | 僅依據提供的紀錄檢查編譯前後藍圖的復原與重做結果，不變更編輯器狀態。 |
| `/ecu:diagnose-missing-assets [asset path] <question>` | 從來源參照追蹤到執行時的使用位置，診斷資產遺失或載入錯誤的原因，不修改專案。 |
| `/ecu:review-game-features <question>` | 僅依據提供的紀錄檢查選用的 Game Feature 外掛程式的相依關係，以及元件的新增與清理情形，不變更專案。 |
| `/ecu:review-level-switches <question>` | 比較編輯器中的目前值與已儲存的值，指出切換、重新載入或建立關卡時可能遺失的未儲存變更。不會改變編輯器狀態。 |
| `/ecu:trace-ability <question>` | 根據現有紀錄排查 GAS 中的技能授予、啟用、資源消耗、冷卻與用戶端預測問題，不會啟用技能或變更遊戲狀態。 |
| `/ecu:trace-mass-smart-objects <question>` | 僅依據提供的紀錄檢查 Mass Entity 處理器執行的資料更新、從 Mass 到 Actor 的資料同步，以及 Smart Object 槽位的預約情形，不變更專案。 |
| `/ecu:trace-pcg <question>` | 僅根據你提供的紀錄，排查 Unreal PCG 圖表在各個網格單元中輸出缺漏、結果不一致或生成緩慢的問題。不重新生成內容。 |
| `/ecu:check-generated-layout <question>` | 僅根據你提供的紀錄，分別檢查生成的關卡配置能否重現，以及能否抵達所有必要的出口。不重新執行產生器。 |
| `/ecu:trace-animation <question>` | 僅根據你提供的圖表或姿勢紀錄，釐清播放動畫蒙太奇時目標骨骼仍未移動的原因。不查詢編輯器，也不從中匯出圖表。 |
| `/ecu:inspect-material-shaders <question>` | 僅根據你提供的紀錄，追查網格綁定的材質、參數覆寫值及材質圖中的連線。區分著色器統計資料與實測的 GPU 處理時間。不變更編輯器狀態或尚未儲存的預覽。 |
| `/ecu:trace-gameplay-ui <question>` | 追查 UMG、Slate 和 CommonUI 中的焦點、輸入傳遞路徑、回呼重複執行及數值顯示錯誤等問題，不變更遊戲或編輯器的狀態。 |
| `/ecu:fab <question>` | 搜尋 Fab 商品、賣家與個人資源庫中的資產，比較各授權方案的價格與資產相容性，並根據現有紀錄說明匯入狀態，無須下載檔案。明確要求匯入指定內容時，ECU 會先顯示匯入選項，經你確認後才開始下載。 |
| `/ecu:fix-crash <symptom or report>` | 核對當機報告與建置版本，重現問題，並驗證修正結果。 |
| `/ecu:profile <scenario and metric>` | 在相同條件下重複量測並比較結果，標明哪些項目還無法下結論。 |
| `/ecu:upgrade-engine <current> to <target>` | 先以唯讀方式評估相容性、目標建置與復原方案。 |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | 選擇專案與目標。直接建置或產生啟動指令碼，也可以從獨立副本封裝外掛程式。 |
| `/ecu:validate-content <scope>` | 使用現有的 C++ 驗證器檢查指定資產，找出尚未涵蓋的情況。 |
| `/ecu:package-game Win64 Development [--smoke <map>]` | 將遊戲封裝到新的封存目錄，並可選擇檢查啟動地圖。 |
| `/ecu:test [filter]` | 在編輯器中或以無圖形介面模式執行自動化測試，逐項回報結果。後者還能核對預期的測試清單。 |
| `/ecu:review [base or files]` | 獨立審查變更，按嚴重程度分級，反覆修正並複查，直到沒有 CRITICAL 或 HIGH 等級的問題。 |
| `/ecu:fix-bug <what goes wrong>` | 先以失敗的測試重現錯誤，再以最小幅度的變更修正錯誤並驗證。 |
| `/ecu:refactor <what>` | 分步重構，每一步都執行測試，確保行為不變。重新命名時使用 CoreRedirects。 |
| `/ecu:refactor-clean [scope]` | 找出未使用的程式碼和殘留檔案，列出依據，只移除你核准的項目。 |

<a name="build"></a>

## 建置專案或外掛程式

部分函式本體的變更可以透過 Live Coding 套用。修改標頭檔、反射宣告、`Build.cs` 或 `.uplugin`，以及新增模組或外掛程式時，請先關閉編輯器再建置。編譯更新後的外掛程式前，請先儲存描述檔中的 `Version` 與 `VersionName`，再核對外掛程式面板顯示的版本。

關閉編輯器會結束面板中的工作階段。請先儲存變更並核對建置目標，再自行關閉編輯器，執行事先產生的啟動指令碼。重新開啟專案後驗證結果。單純產生啟動指令碼不會進行編譯。

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

從終端機操作時，關閉編輯器前須經你確認。若希望建置完成後不重新開啟編輯器，請使用 `--no-reopen`。請將範例中的目標與路徑換成專案的實際值。

| 用途 | 指令 |
| --- | --- |
| 僅重新產生 IDE 專案檔，不編譯 | `/ecu:build --mode regenerate` |
| 重新產生專案檔並編譯 | `/ecu:build --target PilotEditor --mode regenerate-build` |

### 首次啟動編輯器後檢查先前的建置

在 ECU 儲存庫根目錄執行以下指令，沿用原先的建置選項。狀態檢查不會啟動建置，也不會寫入 `Saved/ECU/`。若顯示 `stale`，請先檢視差異，再決定是否執行增量建置。

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### 封裝

預設的外掛程式套件包含原始碼。第二行指令會為目前的桌面平台產生預先編譯的外掛程式。請使用相同的引擎建置版本，在全新的專案中測試。請保留整份套件，包括存放公開標頭檔及模組規則的 `Source/`，以及存放連結器輸入檔的 `Intermediate/`。

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

遊戲需要另外封裝。請將範例中的地圖路徑換成你的啟動地圖路徑。

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## 代理程式與 Unreal 開發規範

| ECU | 用途 |
| --- | --- |
| `ecu:ue-planner` | 設計模組、劃分職責並規劃測試 |
| `ecu:ue-test-writer` | 在實作功能前撰寫自動化測試 |
| `ecu:ue-build-resolver` | 以最小幅度的變更解決建置錯誤 |
| `ecu:ue-cpp-reviewer` | 獨立審查 C++ 程式碼，不修改檔案 |

使用可攜式技能的用戶端會取得各角色的操作指南。共用技能 `unreal-standards` 和 `unreal-mcp` 分別說明開發規範及編輯器整合。遊戲邏輯以 C++ 撰寫，Python 僅用於編輯器內的工作。重新命名符號時請保留既有的藍圖參照。執行階段模組不得依賴編輯器模組。請在各模組的 Build.cs 中宣告相依關係，並在關閉模組時取消啟動階段的註冊。

<a name="hooks"></a>

## 掛鉤與安全性

受信任的掛鉤會檢查工作階段的執行環境、保護產生的檔案和引擎目錄，並可使用 `clang-format` 格式化 C++ 程式碼。可攜式技能預設不安裝掛鉤。啟用原生整合前請先檢閱其內容。

請先備份。若要在 Windows x64 上復原單一含原始碼的外掛程式，請檢視復原預覽，確認範圍僅限該外掛程式。清除整個建置目標可能會影響其他模組。切勿為了省事直接刪除專案的 `Binaries`、`Intermediate` 或 `Saved` 目錄。

[選用的掛鉤](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## 設定與工具

| ECU | 用途 |
| --- | --- |
| `UE_ENGINE_DIR` | 包含 `Engine/` 的引擎根目錄 |
| `ECU_IN_EDITOR=1` / `0` | 手動指定是否在編輯器中執行，覆寫自動偵測結果 |
| `ECU_OFFLINE=1` | 停用遠端更新檢查 |

請在儲存庫根目錄先預覽建置，再產生啟動指令碼。若要建立外掛程式的基本架構、檢查版本、分析模組或執行無圖形介面的測試，請參閱指令碼清單。

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[指令碼清單](../../README.md#helper-scripts) · [相容性](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## 疑難排解

若找不到技能，請檢查安裝範圍，重新啟動用戶端，並確認掛鉤是否已獲信任。如果無法連線至 MCP 伺服器，請檢查編輯器、外掛程式及連線設定，重新啟動後再連線。若面板正在等候核准，請先確認要求執行的操作再重試。

[疑難排解指南](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## 常見問題

**ECU 會建立藍圖嗎？**

可以。`/ecu:blueprint` 預設以唯讀方式檢查現有藍圖。若要建立一個 Actor 藍圖或對現有 Actor 藍圖執行單一範圍編輯，須個別明確提出要求，預覽並核准該項操作。建立前，ECU 會確認專案內容目錄下的目標子資料夾已存在、可寫入，且名稱尚未使用。ECU 會原樣使用已核准且以 `BP_` 開頭的名稱，不會覆寫現有資產。ECU 預設以 C++ 撰寫遊戲邏輯，保留既有的藍圖參照，且不向藍圖開放新的 C++ 介面。

**Grok Build 應該選擇哪個目標？**

Grok Build 編輯器或 Cursor 使用 `cursor`，Grok Build 終端機使用 `grok`。

**建置結果儲存在哪裡？**

請保留 `Saved/ECU/BuildResult.json`，直到下一個工作階段完成建置輸入與輸出的驗證。預設的建置預覽不會產生結果檔或啟動指令碼。

<a name="contribute"></a>

## 參與貢獻與取得支援

請向 `dev` 分支提交翻譯修正，維持指令與識別碼不變，並說明使用哪個用戶端測試了哪些步驟。分享報告前請隱去私人路徑和專案資料。請以非公開方式回報安全問題。

[參與貢獻](../../CONTRIBUTING.md#your-first-pull-request) · [回報安全漏洞](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

本專案獨立開發，採用 MIT 授權條款，與 Epic Games 或 Anthropic 並無隸屬關係。 [MIT](../../LICENSE)
