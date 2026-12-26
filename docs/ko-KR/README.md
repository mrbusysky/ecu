<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="Unreal Engine용 ECU · C++ 개발, 블루프린트 읽기 전용 검사 및 승인을 거친 Actor Blueprint 편집과 생성" />
</h1>

<p align="center" lang="ko-KR"><strong>AI 코딩 에이전트와 함께 C++을 중심으로 Unreal Engine 5.9용 플러그인과 게임플레이 코드를 설계하고 빌드, 테스트, 리뷰할 수 있습니다. 기존 게임플레이 블루프린트(Blueprint)는 기본적으로 읽기 전용으로 진단합니다. 별도로 명시적인 요청을 받고 미리보기를 통해 승인을 얻은 경우에만 기존 Actor Blueprint에서 지정한 한 범위를 편집하거나 새 Actor Blueprint 하나를 생성합니다. ECU는 클라이언트 22종을 지원합니다.</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="../zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <a href="../zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <a href="../ja-JP/README.md" lang="ja-JP">日本語</a> ·
  <a href="../vi-VN/README.md" lang="vi-VN">Tiếng&nbsp;Việt</a> ·
  <a href="../ar/README.md" lang="ar">العربية</a> ·
  <a href="../bn/README.md" lang="bn">বাংলা</a> ·
  <strong lang="ko-KR">한국어</strong> ·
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
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="ECU 후원하기" /></a>
</p>

<a name="start"></a>

## 빠른 시작

Node.js 22 이상과 npm을 사용하세요. C++을 컴파일하려면 Windows, macOS 또는 Linux 환경에 맞는 Unreal Engine 버전별 툴체인을 설치하세요. 에디터를 열지 않고도 설치 내용을 미리 볼 수 있습니다.

```sh
npx @mrbusysky/ecu@latest setup
```

클라이언트를 선택하고 설치 경로를 검토한 뒤 확정하세요. 설치 프로그램에 표시된 절차에 따라 등록하고 클라이언트를 다시 시작한 다음 버전과 보고된 문제를 확인하세요.

```sh
npx @mrbusysky/ecu@latest status --offline
```

[영문 참고 문서](../../README.md) · [설치](../installation.md) · [호환성](../../COMPATIBILITY.md) · [문제 해결 가이드](../troubleshooting.md)

<a name="support"></a>

## 파트너와 후원자

후원금은 실제 Unreal 프로젝트에서 호환성을 테스트하는 데 쓰입니다. 샘플 프로젝트를 공유하거나 테스트에 참여하려면 사용 중인 플랫폼, 엔진 버전, 클라이언트를 Discord에서 알려 주세요.

[ECU 후원하기](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[지원하는 클라이언트](#clients) · [설치 및 업데이트](#installation) · [에디터와 Unreal MCP](#mcp) · [첫 번째 플러그인 만들기](#first-plugin) · [워크플로](#workflows) · [프로젝트 또는 플러그인 빌드](#build) · [에이전트와 Unreal 개발 규칙](#agents) · [훅과 안전 수칙](#hooks) · [설정 및 도구](#settings) · [문제 해결](#troubleshooting) · [자주 묻는 질문](#faq) · [기여 및 지원](#contribute)

<a name="clients"></a>

## 지원하는 클라이언트

| 연동 방식 | 클라이언트와 타깃 ID |
| --- | --- |
| ECU가 관리하는 플러그인 | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| 추가 번들(선택) | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| 추가 훅(선택) | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| 스킬만 설치 | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

클라이언트마다 한 가지 설치 방법을 선택하세요. 설치 마법사를 실행하면 기존 선택 목록이 교체됩니다. 기존 클라이언트를 유지하면서 현재 프로젝트에 Cursor와 OpenCode를 추가하려면 프로젝트 루트에서 다음 명령으로 변경 사항을 미리 확인하세요.

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

내용을 검토한 후에만 `--dry-run`을 빼세요. 사용자 계정 전체에 설치하려면 `--project .`을 생략하세요. `--target all`은 ECU가 관리하는 플러그인 3개를, `--target portable`은 포터블 스킬을 지원하는 클라이언트 19종 전체를 선택합니다. `--native`는 신뢰하는 프로젝트 내에서 해당 기능을 지원하는 클라이언트에만 사용하세요. 플러그인은 사용자 단위로 설치하며, 포터블 스킬은 사용자 또는 프로젝트 단위로 설치할 수 있습니다.

<a name="installation"></a>

## 설치 및 업데이트

체크아웃한 저장소에서 ECU 관리형 설치를 진행할 때는 저장소를 계속 유지할 위치에 두세요. 마지막 명령을 실행하기 전에 미리 보기 결과를 확인하세요.

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

릴리스 아카이브로 설치할 경우 먼저 체크섬을 `SHA256SUMS`와 대조하세요. 수동 등록에는 `ecu-local` 마켓플레이스를 사용하고 관리형 설치에는 `ecu-managed`를 사용합니다. 클라이언트별 안내를 따르세요.

자동 업데이트 확인은 기본적으로 꺼져 있습니다. 업데이트 내용을 미리 확인하고 로컬 변경 사항을 백업한 뒤 안내에 따라 클라이언트에 변경 내용을 반영하세요. 여전히 이전 버전의 스킬이 표시되면 중복 설치 여부를 확인하세요.

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [포터블 스킬](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

ECU 폴더에서 `Skills/ECU/`에 설치할 [Unreal 프로젝트 스킬](../installation.md#unreal-project-skills)을 미리 확인하세요. 경로를 확인한 후에만 `--dry-run`을 제거하세요. 클라이언트 설치는 별도로 관리됩니다.

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## 에디터와 Unreal MCP

에디터에서 Unreal MCP와 필요한 도구 모음을 활성화하세요. All Toolsets는 선택 사항입니다. Unreal Assistant에서 최신 버전으로 업데이트한 클라이언트를 선택하면 패널이 자동으로 에디터에 연결합니다. Unreal MCP에는 인증 기능이 없으므로 로컬 주소 127.0.0.1에서만 접근하도록 유지하세요. 메인 세션에서만 MCP를 한 번에 하나씩 호출하고 연결이 유효한 동안은 이미 조회한 툴 목록을 재사용하세요.

먼저 직접 사용할 수 있는 도구를 사용하세요. 검색 모드에서는 필요한 경우에만 `list_toolsets`를 호출하세요. 이 도구가 보이지 않아도 에디터는 실행 중일 수 있습니다.

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

터미널에서 사용하려면 먼저 프로젝트마다 한 번씩 연결을 설정한 뒤 `.uproject` 파일이 있는 폴더에서 에이전트를 시작하세요. Claude Code 또는 Codex를 사용한다면 에디터 콘솔에서 해당 클라이언트의 설정 명령을 실행하세요.

| 클라이언트 | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

Codex용 `.codex/config.toml` 파일은 해당 파일이 없을 때만 생성됩니다. 기존 설정은 보존하세요. Antigravity에서는 원본 설정의 `mcpServers` 아래에 다음 항목을 추가하세요.

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### 설정 확인

| 클라이언트 | 진단 | 계획 |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| 포터블 스킬 | `ecu-doctor` | `ecu-plan` |

포터블 스킬을 사용하는 경우 클라이언트에 스킬 이름을 지정해 실행을 요청하세요. 진단 명령은 프로젝트, 엔진, 툴체인, MCP를 확인합니다. Codex에서는 `/hooks`에서 훅을 검토하고 신뢰할 수 있는 훅만 허용하세요. `$ecu:install-agents`로 에이전트를 설치하세요. Claude Code에서는 `/ecu:install-rules`로 규칙을 설치할 수 있습니다.

<a name="first-plugin"></a>

## 첫 번째 플러그인 만들기

**요청 예시**

> `/ecu:new-editor-plugin OrbitCheck` 어떤 머티리얼에서도 사용하지 않는 텍스처 목록을 보여 주는 항목을 툴 메뉴에 추가해 주세요. 변경할 파일과 테스트 계획을 먼저 보여 주고 제가 승인할 때까지 편집하지 마세요.

모듈 구성, 종속성, 이름 충돌 여부를 확인하세요. 계획이 승인되면 기능을 구현하기 전에 자동화 테스트를 추가하고 테스트가 실패하는지 확인하세요. 구현 후 플러그인이 로드되는지, 메뉴가 작동하는지, 테스트를 통과하는지 확인하세요. 커밋 전에 변경 사항을 검토하세요.

<a name="workflows"></a>

## 워크플로

다음 워크플로 42개는 Claude Code 명령 형식으로 표기했습니다. 접두사 `/ecu:`를 Codex에서는 `$ecu:`로, Antigravity에서는 `/ecu-`로, 포터블 스킬에서는 `ecu-`로 바꾸세요. 빌드, 게임 패키징, 머티리얼 검사 시에는 해당 명령을 명시적으로 호출해야 합니다.

| 명령 | 용도 |
| --- | --- |
| `/ecu:doctor [folder]` | Node.js, 프로젝트, 엔진, 툴체인, Unreal MCP, clang-format, .gitignore를 점검하고 해결 방법을 제시합니다. |
| `/ecu:plan <what>` | 요청과 프로젝트를 확인하고 모듈 구성과 테스트를 계획합니다. 계획을 저장한 뒤 승인을 기다립니다. |
| `/ecu:new-editor-plugin <Name> [what]` | 에디터용, 런타임용 또는 혼합형 플러그인의 구조를 미리 확인한 뒤 플러그인을 생성하고 빌드, 테스트, 리뷰합니다. |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Editor 또는 Runtime 모듈을 미리 확인한 뒤 추가하고 플러그인 디스크립터를 갱신합니다. |
| `/ecu:add-menu-button <where> <label>` | 툴 메뉴, 툴바 또는 콘텐츠 브라우저의 컨텍스트 메뉴에 항목을 추가합니다. |
| `/ecu:add-editor-tab <Name>` | Slate로 도킹 가능한 탭을 만들고 탭을 여는 메뉴 항목을 추가합니다. |
| `/ecu:add-details-customization <Type>` | UPROPERTY 메타데이터만으로 충분한지 확인한 뒤 필요에 따라 디테일 패널을 사용자 지정합니다. |
| `/ecu:add-settings-page <what>` | 개인 설정은 Editor Preferences에, 팀이 공유하는 기본값은 Project Settings에 추가합니다. |
| `/ecu:add-asset-type <Name>` | 사용자 정의 에셋 클래스, 에셋 정의, 팩토리를 만들고 이름에 붙일 접두사를 정합니다. |
| `/ecu:add-commandlet <Name>` | 헤드리스 일괄 처리 작업을 만듭니다. 기본값은 미리 보기입니다. |
| `/ecu:add-mcp-toolset <what>` | 에이전트가 Unreal MCP를 통해 플러그인 기능을 호출할 수 있게 합니다. |
| `/ecu:add-replicated-feature <what>` | 리플리케이트할 프로퍼티나 컴포넌트 또는 서버 RPC를 추가합니다. 서버에서 모든 클라이언트 요청을 검증하고 여러 플레이어로 테스트합니다. |
| `/ecu:add-online-service <feature> [service]` | 온라인 서브시스템을 통해 로그인, 세션, 친구, 업적, 순위표, 클라우드 저장을 연동합니다. 서비스를 추가하기 전에 승인을 받습니다. |
| `/ecu:add-dedicated-server [platform]` | 서버 빌드 지원 여부를 확인하고 Server 타깃을 설계한 뒤 Windows 및 Linux용 서버 코드를 분리합니다. |
| `/ecu:add-backend-service <feature> [provider]` | 영구 데이터를 관리할 주체를 정하고 서비스를 비교합니다. 공급자별 구현을 분리하고 오프라인 테스트를 계획합니다. |
| `/ecu:editor-script <task> [folder]` | 에디터 전용 Python 일괄 작업을 미리 보고 충돌을 점검한 뒤 승인된 변경 사항을 검증합니다. |
| `/ecu:blueprint [object-path] <question>` | 기본적으로 기존 블루프린트를 읽기 전용으로 진단합니다. 별도로 명시적인 요청을 받고 미리보기 후 승인을 얻으면 기존 Actor Blueprint에서 지정한 한 범위를 편집하거나 확인한 폴더에 `BP_`로 시작하는 승인된 이름 그대로 Actor Blueprint 하나를 생성합니다. 덮어쓰지 않습니다. 게임플레이는 기본적으로 C++로 구현하며 C++ API를 블루프린트에 새로 노출하지 않습니다. |
| `/ecu:review-blueprint-creation <question>` | 제공된 기록으로 액터 블루프린트의 이름, 생성 위치와 저장 조건을 검토합니다. |
| `/ecu:trace-blueprint-branches <question>` | 제공된 기록으로 블루프린트 분기를 추적하고 인스턴스별 값을 비교합니다. |
| `/ecu:review-blueprint-undo-redo <question>` | 제공된 기록만으로 컴파일 전후의 블루프린트 실행 취소 및 다시 실행 결과를 검토합니다. 에디터 상태는 변경하지 않습니다. |
| `/ecu:diagnose-missing-assets [asset path] <question>` | 프로젝트를 변경하지 않고 누락되거나 잘못 로드된 에셋을 원본 참조부터 런타임에 사용하는 지점까지 추적합니다. |
| `/ecu:review-game-features <question>` | 프로젝트를 변경하지 않고 제공된 기록만으로 선택적 Game Feature 플러그인의 의존성과 컴포넌트 추가 및 제거 과정을 검토합니다. |
| `/ecu:review-level-switches <question>` | 현재 값과 저장된 값을 비교하고 레벨을 전환하거나 다시 불러오거나 새로 만들 때 잃을 수 있는 미저장 변경 사항을 알려 줍니다. 에디터 상태는 변경하지 않습니다. |
| `/ecu:trace-ability <question>` | 기존 기록을 바탕으로 GAS의 어빌리티 부여, 활성화, 비용, 쿨다운, 클라이언트 예측 관련 문제를 진단합니다. 어빌리티를 활성화하거나 게임 상태를 변경하지 않습니다. |
| `/ecu:trace-mass-smart-objects <question>` | 제공된 기록만으로 Mass Entity 프로세서의 데이터 갱신, Mass에서 액터로의 데이터 동기화, Smart Object 슬롯 예약을 점검합니다. 프로젝트는 변경하지 않습니다. |
| `/ecu:trace-pcg <question>` | 제공된 기록만으로 Unreal PCG 그래프의 셀별 출력 누락, 결과 불일치, 생성 지연을 진단합니다. 콘텐츠를 다시 생성하지 않습니다. |
| `/ecu:check-generated-layout <question>` | 제공된 기록만으로 생성된 레벨의 배치가 재현되는지와 필수 출구에 도달할 수 있는지를 각각 확인합니다. 생성 과정을 다시 실행하지 않습니다. |
| `/ecu:trace-animation <question>` | 몽타주가 재생돼도 대상 본이 움직이지 않는 원인을 제공된 그래프나 포즈 기록만으로 진단합니다. 에디터에 정보를 요청하거나 그래프를 내보내지 않습니다. |
| `/ecu:inspect-material-shaders <question>` | 제공된 기록만으로 메시에 할당된 머티리얼, 파라미터 오버라이드, 그래프 연결을 추적합니다. 셰이더 통계와 실제로 측정한 GPU 처리 시간을 구분하며 에디터나 저장하지 않은 미리 보기를 변경하지 않습니다. |
| `/ecu:trace-gameplay-ui <question>` | 게임이나 에디터를 변경하지 않고 UMG, Slate, CommonUI에서 포커스, 입력 전달 경로, 콜백 중복 실행, 잘못 표시된 값을 추적합니다. |
| `/ecu:fab <question>` | Fab 상품과 판매자, 내 라이브러리의 에셋을 검색합니다. 라이선스별 가격과 호환성을 비교하고 다운로드 없이 기존 기록을 바탕으로 임포트 상태를 설명합니다. 특정 콘텐츠를 가져오도록 요청하면 설정을 먼저 보여 주고 승인을 받은 후에만 다운로드합니다. |
| `/ecu:fix-crash <symptom or report>` | 크래시 보고서가 빌드와 일치하는지 확인하고 문제를 재현한 뒤 원인에 맞게 수정하고 검증합니다. |
| `/ecu:profile <scenario and metric>` | 동일한 조건에서 반복 측정한 결과를 비교하고 결론을 내리기 어려운 항목을 표시합니다. |
| `/ecu:upgrade-engine <current> to <target>` | 먼저 파일을 변경하지 않고 호환성, 타깃 빌드, 복구 방법을 평가합니다. |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | 프로젝트와 타깃을 선택해 빌드하거나 실행 스크립트를 준비합니다. 별도 복사본에서 플러그인을 패키징할 수도 있습니다. |
| `/ecu:validate-content <scope>` | 기존 C++ 검증기로 지정한 에셋을 검사하고 검증이 빠진 부분을 찾습니다. |
| `/ecu:package-game Win64 Development [--smoke <map>]` | 게임을 새 아카이브 폴더에 패키징합니다. 시작 맵 확인 여부도 선택할 수 있습니다. |
| `/ecu:test [filter]` | 에디터 또는 헤드리스 모드에서 자동화 테스트를 실행하고 결과를 개별 보고합니다. 헤드리스 모드에서는 예상 테스트 목록과 대조할 수 있습니다. |
| `/ecu:review [base or files]` | 독립적으로 리뷰하고 문제를 심각도별로 분류합니다. CRITICAL 및 HIGH 등급의 문제가 남지 않을 때까지 수정과 검토를 반복합니다. |
| `/ecu:fix-bug <what goes wrong>` | 실패하는 테스트로 버그를 재현한 뒤 최소한의 수정으로 해결하고 검증합니다. |
| `/ecu:refactor <what>` | 동작을 유지하면서 작은 단위로 리팩터링하고 매번 테스트합니다. 이름을 변경할 때는 CoreRedirects를 사용합니다. |
| `/ecu:refactor-clean [scope]` | 쓰이지 않는 코드와 남은 파일을 찾아 근거를 제시하고 승인된 항목만 제거합니다. |

<a name="build"></a>

## 프로젝트 또는 플러그인 빌드

일부 함수 본문 변경은 라이브 코딩(Live Coding)으로 적용할 수 있습니다. 헤더, 리플렉션 선언, `Build.cs`, `.uplugin`을 변경하거나 새 모듈이나 플러그인을 추가한 경우에는 에디터를 닫고 빌드하세요. 업데이트한 플러그인을 컴파일하기 전에 디스크립터의 `Version`과 `VersionName`을 저장하고 플러그인 패널에 표시된 버전을 확인하세요.

에디터를 닫으면 패널 세션도 종료됩니다. 작업을 저장하고 빌드 타깃을 확인한 뒤 직접 에디터를 닫고 준비된 실행 스크립트를 실행하세요. 프로젝트를 다시 열어 결과를 확인하세요. 실행 스크립트를 준비하는 것만으로는 컴파일이 시작되지 않습니다.

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

터미널에서는 에디터를 닫기 전에 사용자 확인을 받습니다. 빌드 후 에디터를 다시 열지 않으려면 `--no-reopen`을 사용하세요. 예시의 타깃과 경로는 실제 프로젝트에 맞게 바꾸세요.

| 용도 | 명령 |
| --- | --- |
| 컴파일하지 않고 IDE 프로젝트 파일만 다시 생성 | `/ecu:build --mode regenerate` |
| 프로젝트 파일 재생성 및 컴파일 | `/ecu:build --target PilotEditor --mode regenerate-build` |

### 첫 실행 후 기존 빌드 확인

체크아웃한 ECU 저장소 루트에서 원래 빌드 옵션을 그대로 사용해 다음 명령을 실행하세요. 상태를 확인할 때는 빌드하거나 `Saved/ECU/`에 파일을 쓰지 않습니다. 결과가 `stale`이면 증분 빌드를 진행하기 전에 변경 사항을 살펴보세요.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### 패키징

기본적으로 플러그인 패키지에는 소스 코드가 포함됩니다. 두 번째 명령은 현재 데스크톱 플랫폼에 맞춰 미리 컴파일한 플러그인을 만듭니다. 같은 엔진 빌드로 새 프로젝트를 만들어 테스트하세요. 공개 헤더와 모듈 규칙이 있는 `Source/` 및 링커 입력 파일이 있는 `Intermediate/`를 포함해 패키지 전체를 유지하세요.

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

게임 패키징은 별도 작업입니다. 예시의 맵을 프로젝트의 시작 맵으로 바꾸세요.

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## 에이전트와 Unreal 개발 규칙

| ECU | 용도 |
| --- | --- |
| `ecu:ue-planner` | 모듈 구성, 역할 분담, 테스트 설계 |
| `ecu:ue-test-writer` | 구현 전 자동화 테스트 작성 |
| `ecu:ue-build-resolver` | 최소한의 변경으로 빌드 오류 해결 |
| `ecu:ue-cpp-reviewer` | 파일을 편집하지 않고 독립적으로 C++ 코드 리뷰 |

포터블 스킬을 사용하는 클라이언트에는 역할별 가이드가 제공됩니다. 공통 스킬 `unreal-standards`와 `unreal-mcp`는 각각 개발 규칙과 에디터 연동을 다룹니다. 게임플레이는 C++로 구현하고 Python은 에디터에서만 사용하세요. 심벌 이름을 바꿀 때 기존 블루프린트 참조를 유지하세요. 런타임 모듈은 에디터 모듈에 의존할 수 없습니다. 각 모듈의 Build.cs에 종속성을 선언하고 모듈 시작 시 등록한 항목은 종료 시 등록 해제하세요.

<a name="hooks"></a>

## 훅과 안전 수칙

신뢰하도록 설정한 훅은 세션 환경을 확인하고 생성된 파일과 엔진 폴더를 보호합니다. `clang-format`으로 C++ 코드 서식도 정리할 수 있습니다. 포터블 스킬은 기본적으로 훅을 설치하지 않습니다. 네이티브 연동을 활성화하기 전에 내용을 검토하세요.

먼저 백업을 만드세요. Windows x64에서 소스 코드가 있는 플러그인 하나를 복구하려면 미리 보기에서 해당 플러그인만 복구 대상인지 확인하세요. 타깃 전체를 정리하면 다른 모듈도 영향을 받을 수 있습니다. 절차를 줄이기 위해 프로젝트의 `Binaries`, `Intermediate`, `Saved` 폴더를 삭제하지 마세요.

[추가 훅(선택)](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## 설정 및 도구

| ECU | 용도 |
| --- | --- |
| `UE_ENGINE_DIR` | `Engine/` 폴더가 있는 엔진 루트 |
| `ECU_IN_EDITOR=1` / `0` | 자동 감지 대신 에디터 내 실행 여부를 직접 지정 |
| `ECU_OFFLINE=1` | 원격 업데이트 확인 비활성화 |

저장소 루트에서 빌드 내용을 미리 확인한 다음 실행 스크립트를 준비하세요. 기본 구조 생성, 버전 확인, 모듈 분석, 헤드리스 테스트에는 스크립트 목록을 참고하세요.

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[스크립트 목록](../../README.md#helper-scripts) · [호환성](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## 문제 해결

스킬이 보이지 않으면 설치 범위를 확인하고 클라이언트를 다시 시작한 다음 훅 실행을 허용했는지 확인하세요. MCP 서버에 연결할 수 없으면 에디터, 플러그인, 연결 설정을 확인하고 에디터를 다시 시작한 뒤 재연결하세요. 승인 대기 중이라면 요청된 작업이 무엇인지 정확히 확인한 다음 다시 시도하세요.

[문제 해결 가이드](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## 자주 묻는 질문

**ECU가 블루프린트를 생성하나요?**

네. Actor Blueprint 하나를 만들려면 진단과 별도로 생성을 명시적으로 요청하고 미리보기에서 폴더, 이름, 부모 클래스와 그래프를 확인한 뒤 승인하세요. ECU는 기존 폴더에 쓸 수 있는지 확인하고 `BP_`로 시작하는 승인된 이름을 그대로 사용합니다. 이름이 충돌하면 덮어쓰지 않고 중단합니다. `/ecu:blueprint`는 기본적으로 읽기 전용으로 진단합니다. 기존 Actor Blueprint를 편집할 때도 별도 요청과 미리보기 후 승인이 필요하며, 지정한 한 범위만 수정합니다. 기존 참조를 유지하고 게임플레이는 기본적으로 C++로 구현하며 C++ API를 블루프린트에 새로 노출하지 않습니다.

**Grok Build에는 어떤 타깃을 사용해야 하나요?**

Grok Build 에디터 또는 Cursor에는 `cursor`를, Grok Build 터미널에는 `grok`을 사용하세요.

**빌드 결과는 어디에 저장되나요?**

다음 세션에서 빌드 입력과 출력 검증이 끝날 때까지 `Saved/ECU/BuildResult.json`을 유지하세요. 기본 빌드 미리 보기에서는 결과 파일이나 실행 스크립트가 생성되지 않습니다.

<a name="contribute"></a>

## 기여 및 지원

번역 수정은 `dev` 브랜치로 제출하세요. 명령과 식별자는 변경하지 말고 테스트에 사용한 클라이언트와 진행한 절차를 알려 주세요. 보고서를 공유하기 전에 개인 경로와 프로젝트 데이터를 가리세요. 보안 문제는 비공개로 신고하세요.

[기여하기](../../CONTRIBUTING.md#your-first-pull-request) · [취약점 신고](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

MIT 라이선스로 배포하는 독립 프로젝트이며 Epic Games 또는 Anthropic과 제휴 관계가 없습니다. [MIT](../../LICENSE)
