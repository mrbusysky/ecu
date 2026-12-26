<h1 align="center">
  <img src="../ecu-overview.svg" width="100%" alt="Unreal Engine 向け ECU · C++ 開発、読み取り専用の Blueprint 調査、承認を経た Actor Blueprint の編集と作成" />
</h1>

<p align="center" lang="ja-JP"><strong>AI コーディングエージェントと一緒に、C++ を中心とした Unreal Engine 5.9 のプラグインやゲームプレイコードの実装を計画し、ビルド、テスト、レビューまで進められます。既存のゲームプレイ用ブループリント（Blueprint）の診断は既定で読み取り専用です。別途、明示的な依頼があり、プレビュー後に承認を得た場合に限り、既存の Actor Blueprint の指定範囲を 1 か所編集するか、Actor Blueprint を 1 つ作成します。ECU は 22 種類のクライアントに対応しています。</strong></p>

<p align="center">
  <a href="../../README.md" lang="en">English</a> ·
  <a href="../zh-CN/README.md" lang="zh-CN">简体中文</a> ·
  <a href="../zh-TW/README.md" lang="zh-TW">繁體中文</a> ·
  <strong lang="ja-JP">日本語</strong> ·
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
  <a href="#support"><img src="https://img.shields.io/badge/Support-ECU-F0A133?logo=githubsponsors&amp;logoColor=white" alt="ECU を支援する" /></a>
</p>

<a name="start"></a>

## クイックスタート

Node.js 22 以降と npm を使用します。C++ をコンパイルするには、Windows、macOS、Linux の各環境で Unreal Engine のバージョンに合ったツールチェーンを用意してください。エディタを閉じたままでもインストール内容をプレビューできます。

```sh
npx @mrbusysky/ecu@latest setup
```

使用するクライアントを選択し、インストール先を確認してから確定します。インストーラーが表示する手順に沿って登録し、クライアントを再起動します。バージョンと、問題が報告されていないかを確認してください。

```sh
npx @mrbusysky/ecu@latest status --offline
```

[英語版のリファレンス](../../README.md) · [インストール](../installation.md) · [互換性](../../COMPATIBILITY.md) · [トラブルシューティングガイド](../troubleshooting.md)

<a name="support"></a>

## パートナーとスポンサー

ご支援は、実際の Unreal プロジェクトでの互換性テストに役立てています。サンプルプロジェクトの提供やテストにご協力いただける方は、ご使用のプラットフォーム、エンジンのバージョン、クライアントを Discord でお知らせください。

[ECU を支援する](../../SPONSORING.md) · [Patreon](https://www.patreon.com/cw/mrbusysky) · [Buy Me a Coffee](https://buymeacoffee.com/mrsky) · [Discord](https://discord.gg/p5sjzMGJkx)

[対応クライアント](#clients) · [インストールと更新](#installation) · [エディタと Unreal MCP](#mcp) · [初めてのプラグイン作成](#first-plugin) · [ワークフロー](#workflows) · [プロジェクトまたはプラグインのビルド](#build) · [エージェントと Unreal の開発規約](#agents) · [フックと安全対策](#hooks) · [設定とツール](#settings) · [トラブルシューティング](#troubleshooting) · [よくある質問](#faq) · [コントリビューションとサポート](#contribute)

<a name="clients"></a>

## 対応クライアント

| 連携方法 | クライアントとターゲット ID |
| --- | --- |
| ECU が管理するプラグイン | Claude Code (`claude`), Codex (`codex`), Antigravity (`antigravity`) |
| 任意で追加できるバンドル | Kimi Code (`kimi`), Gemini CLI (`gemini`), CodeBuddy (`codebuddy`), Qoder (`qoder`) |
| 任意で追加できるフック | Grok Build editor / Cursor (`cursor`), OpenCode (`opencode`), GitHub Copilot (`copilot`), Grok Build terminal (`grok`), Qwen Code (`qwen`), Mistral Vibe (`mistral-vibe`), Hermes Agent (`hermes`), OpenClaw (`openclaw`), Kiro (`kiro`), Pi Coding Agent (`pi`) |
| スキルのみ | Zed (shared Agent Skills) (`zed`), JoyCode (`joycode`), AdaL (`adal`), Trae (`trae`), DeepSeek Harness (`deepseek`) |

クライアントごとにインストール方法を一つ選んでください。セットアップウィザードを実行すると、管理対象の一覧が置き換わります。現在の選択を維持したままプロジェクトに Cursor と OpenCode を追加するには、まずプロジェクトのルートで次のコマンドを実行して変更内容を確認します。

```sh
npx @mrbusysky/ecu@latest install --target cursor,opencode --project . --dry-run
```

プレビューを確認してから `--dry-run` を外します。ユーザー単位でインストールする場合は `--project .` を省略します。`--target all` は管理対象のプラグイン 3 種類、`--target portable` はポータブルスキルに対応する全 19 クライアントを選択します。`--native` は信頼できるプロジェクトで、対応するクライアントに限って有効にしてください。プラグインはユーザー単位、ポータブルスキルはユーザー単位またはプロジェクト単位でインストールできます。

<a name="installation"></a>

## インストールと更新

チェックアウトしたリポジトリから管理用インストーラーを使う場合は、リポジトリを移動せずに済む場所に置きます。最後のコマンドを実行する前にプレビューを確認してください。

```sh
git clone https://github.com/mrbusysky/ecu.git
cd ecu
node cli/ecu.mjs doctor --offline
node cli/ecu.mjs setup --target all --offline --dry-run
```

```sh
node cli/ecu.mjs setup
```

リリースのアーカイブを使う場合は、インストール前にチェックサムを `SHA256SUMS` と照合してください。手動で登録する場合のマーケットプレイスは `ecu-local`、インストーラーによる管理の場合は `ecu-managed` です。クライアント別の手順に従ってください。

更新の自動チェックは既定でオフです。更新内容をプレビューし、ローカルの変更をバックアップしてから、案内に従ってクライアントに変更を反映します。古いスキルが表示される場合は、別の場所にもインストールしていないか確認してください。

[GitHub Releases](../installation.md#install-from-a-github-release) · [ecu-managed](../installation.md#update-a-managed-installation) · [ecu-local](../../README.md#manual-checkout) · [ポータブルスキル](../installation.md#portable-skills) · [DeepSeek Harness](../installation.md#deepseek-harness) · [DeepSeek + OpenCode](../../README.md#deepseek-with-opencode)

ECU のルートで、`Skills/ECU/` に配置する [Unreal プロジェクト用スキル](../installation.md#unreal-project-skills)のインストール内容を確認します。パスを確認してから `--dry-run` を外してください。クライアント側のインストールとは別に管理します。

```sh
node cli/ecu.mjs install --unreal --project "path/to/project" --offline --dry-run
```

<a name="mcp"></a>

## エディタと Unreal MCP

エディタで Unreal MCP と必要なツールセットを有効にします。All Toolsets は任意です。Unreal Assistant で最新版に更新したクライアントを選ぶと、パネルが自動的にエディタに接続します。Unreal MCP には認証機能がないため、接続先はローカルの 127.0.0.1 に限定してください。MCP を呼び出すのはメインセッションのみです。呼び出しは一度に 1 件とし、接続が有効な間は取得済みのツール一覧を再利用します。

まずは直接利用できるツールを使います。検索モードでは、必要な場合に限り `list_toolsets` を呼び出します。このツールが表示されなくても、エディタが起動している場合があります。

- **Edit → Plugins → Unreal MCP**
- **Edit → Editor Preferences → Unreal Assistant**

ターミナルから利用する場合は、プロジェクトごとに初回のみ接続を設定し、`.uproject` があるフォルダからエージェントを起動します。Claude Code または Codex の接続を設定するには、エディタのコンソールで対応するコマンドを実行してください。

| クライアント | Unreal Engine |
| --- | --- |
| Claude Code | `ModelContextProtocol.GenerateClientConfig ClaudeCode` → `.mcp.json` |
| Codex | `ModelContextProtocol.GenerateClientConfig Codex` → `.codex/config.toml` |
| Antigravity | Manage MCP Servers → View raw config |

Codex 用の `.codex/config.toml` はファイルが存在しない場合にのみ作成されます。既存の設定は残してください。Antigravity では、設定ファイルを直接編集する画面で `mcpServers` に次の項目を追加します。

```text
"unreal-mcp": { "serverUrl": "http://127.0.0.1:8000/mcp" }
```

### セットアップの確認

| クライアント | 診断 | 計画 |
| --- | --- | --- |
| Claude Code | `/ecu:doctor` | `/ecu:plan` |
| Codex | `$ecu:doctor` | `$ecu:plan` |
| Antigravity | `/ecu-doctor` | `/ecu-plan` |
| ポータブルスキル | `ecu-doctor` | `ecu-plan` |

ポータブルスキルを使う場合は、スキル名を指定してクライアントに実行を依頼します。診断ではプロジェクト、エンジン、ツールチェーン、MCP を確認します。Codex では `/hooks` でフックの内容を確認し、信頼できるものだけに実行を許可します。`$ecu:install-agents` でエージェントをインストールします。Claude Code では `/ecu:install-rules` でルールをインストールできます。

<a name="first-plugin"></a>

## 初めてのプラグイン作成

**依頼の例**

> `/ecu:new-editor-plugin OrbitCheck` どのマテリアルにも使われていないテクスチャを一覧表示する項目を「ツール」メニューに追加してください。変更予定のファイルとテスト内容を先に示し、私が承認するまで編集を待ってください。

モジュール構成、依存関係、名前の重複を確認します。計画の承認後、まず未実装の状態では失敗する自動テストを追加し、失敗を確認してから機能を実装します。プラグインが読み込まれ、メニューが動作し、テストが通ることを確認します。コミット前に差分をレビューしてください。

<a name="workflows"></a>

## ワークフロー

以下の 42 個のワークフローでは Claude Code のコマンド表記を使っています。接頭辞 `/ecu:` は、Codex では `$ecu:`、Antigravity では `/ecu-`、ポータブルスキルでは `ecu-` に置き換えます。ビルド、ゲームのパッケージ化、マテリアルの調査には、それぞれのコマンドを明示的に呼び出してください。

| コマンド | 用途 |
| --- | --- |
| `/ecu:doctor [folder]` | Node.js、プロジェクト、エンジン、ツールチェーン、Unreal MCP、clang-format、.gitignore を診断し、対処方法を示します。 |
| `/ecu:plan <what>` | 依頼内容とプロジェクトを確認し、モジュール構成とテストを計画します。計画を保存し、承認を待ちます。 |
| `/ecu:new-editor-plugin <Name> [what]` | エディタ用、ランタイム用、または両方のモジュールを含むプラグインの構成をプレビューし、作成、ビルド、テスト、レビューを行います。 |
| `/ecu:add-module <plugin> <Name> [Type] [LoadingPhase]` | Editor または Runtime モジュールの追加内容を確認し、モジュールとプラグイン記述ファイルを更新します。 |
| `/ecu:add-menu-button <where> <label>` | ツールメニュー、ツールバー、またはコンテンツブラウザのコンテキストメニューに項目を追加します。 |
| `/ecu:add-editor-tab <Name>` | Slate でドッキング可能なタブを作り、タブを開くメニュー項目を追加します。 |
| `/ecu:add-details-customization <Type>` | UPROPERTY のメタデータだけで対応できるかを確認し、必要に応じて詳細パネルをカスタマイズします。 |
| `/ecu:add-settings-page <what>` | 個人用の設定を Editor Preferences に、チームで共有する既定値を Project Settings に追加します。 |
| `/ecu:add-asset-type <Name>` | 独自のアセットクラス、アセット定義、ファクトリを作成し、名前の接頭辞を決めます。 |
| `/ecu:add-commandlet <Name>` | ヘッドレスで実行できるバッチ処理を作成します。既定ではプレビューのみです。 |
| `/ecu:add-mcp-toolset <what>` | エージェントが Unreal MCP 経由でプラグインの機能を呼び出せるようにします。 |
| `/ecu:add-replicated-feature <what>` | プロパティのレプリケーション、サーバー RPC、またはレプリケートするコンポーネントを追加します。サーバー側で全リクエストを検証し、複数プレイヤーでテストします。 |
| `/ecu:add-online-service <feature> [service]` | オンラインサブシステムを通じて、ログイン、セッション、フレンド、実績、ランキング、クラウドセーブを扱います。サービスの追加前に確認を求めます。 |
| `/ecu:add-dedicated-server [platform]` | サーバーをビルドできるかを調べ、Server ターゲットを設計し、Windows と Linux のサーバー用コードを分離します。 |
| `/ecu:add-backend-service <feature> [provider]` | 永続データの管理主体を決め、サービスを比較し、プロバイダーごとの処理を分離してオフラインテストを計画します。 |
| `/ecu:editor-script <task> [folder]` | エディタ専用の Python バッチ処理をプレビューし、競合を調べ、承認された変更の結果を検証します。 |
| `/ecu:blueprint [object-path] <question>` | 既定では既存のブループリントを読み取り専用で診断します。別途、明示的な依頼とプレビュー後の承認があれば、既存の Actor Blueprint の指定範囲を 1 か所編集するか、確認済みのフォルダに `BP_` で始まる承認済みの名前をそのまま使って Actor Blueprint を 1 つ作成します。上書きはしません。ゲームプレイは原則 C++ で実装し、Blueprint に新たな C++ API は公開しません。 |
| `/ecu:review-blueprint-creation <question>` | 提供された記録から Actor Blueprint の名前、作成先、保存条件を確認します。 |
| `/ecu:trace-blueprint-branches <question>` | 提供された記録から Blueprint の分岐をたどり、インスタンスごとの値を比較します。 |
| `/ecu:review-blueprint-undo-redo <question>` | 提供された記録だけを使い、コンパイル前後の Blueprint の取り消しとやり直しの結果を確認します。エディタの状態は変更しません。 |
| `/ecu:diagnose-missing-assets [asset path] <question>` | プロジェクトを変更せずに、見つからないアセットや正しく読み込まれないアセットを参照元から実行時の使用箇所まで追跡します。 |
| `/ecu:review-game-features <question>` | プロジェクトを変更せず、提供された記録だけを使って、オプションの Game Feature プラグインの依存関係とコンポーネントの追加・削除を確認します。 |
| `/ecu:review-level-switches <question>` | エディタ上の現在値と保存済みの値を比較し、レベルの切り替え、再読み込み、新規作成で失われるおそれのある未保存の変更を示します。エディタの状態は変更しません。 |
| `/ecu:trace-ability <question>` | 既存の記録をもとに、GAS のアビリティの付与、発動、コスト、クールダウン、クライアント側の予測に関する問題を調べます。アビリティの発動やゲーム状態の変更は行いません。 |
| `/ecu:trace-mass-smart-objects <question>` | 提供された記録だけを使い、Mass Entity のプロセッサによる更新、Mass からアクターへのデータ同期、Smart Object のスロット予約を調べます。プロジェクトは変更しません。 |
| `/ecu:trace-pcg <question>` | 提供された記録だけを使い、Unreal の PCG グラフでセルごとに出力が欠ける、結果が安定しない、生成に時間がかかるといった問題を調べます。再生成は行いません。 |
| `/ecu:check-generated-layout <question>` | 提供された記録だけを使い、生成されたレベルのレイアウトに再現性があるか、必須の出口に到達できるかを個別に調べます。生成処理は再実行しません。 |
| `/ecu:trace-animation <question>` | モンタージュを再生しても対象のボーンが動かない原因を、提供されたグラフやポーズの記録だけで調べます。エディタへの問い合わせやグラフのエクスポートは行いません。 |
| `/ecu:inspect-material-shaders <question>` | 提供された記録だけをもとに、メッシュへのマテリアルの割り当て、パラメータのオーバーライド、グラフの接続を調べます。シェーダーの統計と GPU 処理時間の実測値を区別し、エディタや未保存のプレビューは変更しません。 |
| `/ecu:trace-gameplay-ui <question>` | ゲームやエディタを変更せずに、UMG、Slate、CommonUI のフォーカス、入力の経路、コールバックの重複実行、誤った表示値を調べます。 |
| `/ecu:fab <question>` | Fab の商品や販売者、自分のライブラリ内のアセットを検索します。ライセンスごとの価格と互換性を比較し、ダウンロードせずに記録からインポート状況を説明します。特定のコンテンツのインポートを依頼すると、設定を表示し、承認を得てからダウンロードを開始します。 |
| `/ecu:fix-crash <symptom or report>` | クラッシュレポートとビルドを照合し、現象を再現して原因箇所の修正を検証します。 |
| `/ecu:profile <scenario and metric>` | 同じ条件で繰り返し測定して比較し、判断に必要なデータが足りない箇所を示します。 |
| `/ecu:upgrade-engine <current> to <target>` | まずファイルを変更せずに、互換性、ターゲットのビルド、復旧手順を評価します。 |
| `/ecu:build [--project <path>] [--target <name>] [--plugin <name>] [--mode <operation>] [--package] [--no-reopen]` | プロジェクトとターゲットを選び、ビルドを実行するか起動スクリプトを用意します。別に用意したコピーからプラグインをパッケージ化することもできます。 |
| `/ecu:validate-content <scope>` | 既存の C++ バリデータで指定したアセットを検査し、検証範囲の不足を特定します。 |
| `/ecu:package-game Win64 Development [--smoke <map>]` | ゲームを新しい出力先にパッケージ化します。起動マップの確認も選択できます。 |
| `/ecu:test [filter]` | エディタ内またはヘッドレスで自動テストを実行し、結果を個別に報告します。ヘッドレスでは予定したテスト一覧と照合できます。 |
| `/ecu:review [base or files]` | 独立したレビューで指摘を重要度別に分類し、CRITICAL と HIGH の指摘がなくなるまで修正と再確認を繰り返します。 |
| `/ecu:fix-bug <what goes wrong>` | まず失敗するテストでバグを再現し、最小限の修正を加えて効果を確認します。 |
| `/ecu:refactor <what>` | 動作を保ちながら小さな単位でリファクタリングし、都度テストします。名前の変更には CoreRedirects を使います。 |
| `/ecu:refactor-clean [scope]` | 使われていないコードや不要になったファイルを根拠とともに示し、承認された項目だけを削除します。 |

<a name="build"></a>

## プロジェクトまたはプラグインのビルド

関数本体だけの変更には Live Coding を使える場合があります。ヘッダー、リフレクションの宣言、`Build.cs`、`.uplugin` を変更した場合や、モジュールやプラグインを追加した場合は、エディタを閉じてからビルドします。プラグインを更新するときは、コンパイル前に 記述ファイルの `Version` と `VersionName` を保存し、プラグインパネルのバージョン表示を確認してください。

エディタを閉じるとパネルのセッションも終了します。作業内容を保存し、ビルド対象を確認してから、ご自身でエディタを閉じ、用意された起動スクリプトを実行してください。プロジェクトを開き直して結果を確認します。スクリプトを作成するだけではコンパイルは始まりません。

| OS | `Saved/ECU/` |
| --- | --- |
| Windows | `ECUBuild.bat` |
| macOS | `ECUBuild.command` |
| Linux | `ECUBuild.sh` |

ターミナルから操作する場合は、エディタを閉じる前に確認を求められます。ビルド後も閉じておくには `--no-reopen` を指定します。例のターゲット名とパスは実際のものに置き換えてください。

| 用途 | コマンド |
| --- | --- |
| コンパイルせずに IDE 用プロジェクトファイルを再生成 | `/ecu:build --mode regenerate` |
| プロジェクトファイルの再生成とコンパイル | `/ecu:build --target PilotEditor --mode regenerate-build` |

### 初回起動後に既存のビルドを確認する

チェックアウトした ECU のルートで、元のビルドと同じオプションを指定して次のコマンドを実行します。状態確認ではビルドも `Saved/ECU/` への書き込みも行いません。`stale` と表示された場合は、差分を確認してから必要に応じて増分ビルドを実行してください。

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot" --status
```

### パッケージ化

既定ではプラグインのパッケージにソースコードが含まれます。2 番目のコマンドは現在のデスクトップ環境向けにプリコンパイルしたプラグインを作成します。同じエンジンビルドで新規プロジェクトを作成し、動作を確認してください。パッケージはそのまま残してください。`Source/` には公開ヘッダーとモジュールルールが、`Intermediate/` にはリンカーの入力ファイルが入っています。

```text
/ecu:build --plugin OrbitCheck --package
/ecu:build --plugin OrbitCheck --package --binary-only
```

ゲームのパッケージ化は別の操作です。例のマップをプロジェクトの起動マップに置き換えてください。

```text
/ecu:package-game Win64 Development --smoke /Game/Maps/Entry
```

[UE 5.9](../../COMPATIBILITY.md#repeat-the-unreal-check) · [--binary-only](../../skills/unreal-standards/references/plugin-packaging.md#binary-only-distribution)

<a name="agents"></a>

## エージェントと Unreal の開発規約

| ECU | 用途 |
| --- | --- |
| `ecu:ue-planner` | モジュール構成、責務の分担、テストを設計 |
| `ecu:ue-test-writer` | 実装前に自動テストを作成 |
| `ecu:ue-build-resolver` | 最小限の変更でビルドエラーを解消 |
| `ecu:ue-cpp-reviewer` | ファイルを編集せずに独立した視点で C++ をレビュー |

ポータブルスキルを使うクライアントには、役割ごとのガイドが付属します。共通スキルの `unreal-standards` は開発規約を、`unreal-mcp` はエディタとの連携を扱います。ゲームプレイは C++ で実装し、Python の使用はエディタ内に限定します。シンボル名を変更するときはブループリントからの参照を維持します。ランタイムモジュールがエディタモジュールに依存しないようにし、依存関係は各モジュールの Build.cs に明記します。モジュール起動時の登録は終了時に解除します。

<a name="hooks"></a>

## フックと安全対策

実行を許可したフックはセッションの実行環境を確認し、生成ファイルやエンジンのフォルダを保護します。`clang-format` で C++ コードを整形することもできます。ポータブルスキルでは既定でフックはインストールされません。ネイティブ連携を有効にする前に内容を確認してください。

事前にバックアップを取ってください。Windows x64 でソースコードがあるプラグインを一つだけ復旧する場合は、プレビューで対象がそのプラグインに限られていることを確認します。ターゲット全体をクリーンすると、ほかのモジュールにも影響することがあります。手順を省くためにプロジェクトの `Binaries`、`Intermediate`、`Saved` を削除しないでください。

[任意で追加できるフック](../installation.md#native-client-matrix) · [Win64 x64](../troubleshooting.md#recover-one-plugin-on-windows-x64)

<a name="settings"></a>

## 設定とツール

| ECU | 用途 |
| --- | --- |
| `UE_ENGINE_DIR` | `Engine/` フォルダを含むエンジンのルート |
| `ECU_IN_EDITOR=1` / `0` | 自動検出に代えてエディタ内での実行かどうかを指定 |
| `ECU_OFFLINE=1` | リモートでの更新チェックを無効化 |

リポジトリのルートでビルドをプレビューしてから、起動スクリプトを用意します。ひな形の作成、バージョン確認、モジュール解析、ヘッドレステストについてはスクリプト一覧をご覧ください。

```sh
node scripts/build-project.mjs --project "C:/Projects/Pilot"
```

[スクリプト一覧](../../README.md#helper-scripts) · [互換性](../../COMPATIBILITY.md)

<a name="troubleshooting"></a>

## トラブルシューティング

スキルが見つからない場合は、インストール範囲を確認し、クライアントを再起動して、フックの実行を許可したか確認します。MCP サーバーに接続できない場合はエディタ、プラグイン、接続設定を確認し、再起動後に再接続します。承認待ちの場合は要求された操作の内容を確認してから再試行してください。

[トラブルシューティングガイド](../troubleshooting.md) · [Unreal MCP](../../README.md#connect-the-unreal-mcp)

<a name="faq"></a>

## よくある質問

**ECU はブループリントを作成しますか？**

はい。Actor Blueprint を 1 つ作成するには、診断とは別に明示的に依頼し、保存先、名前、親クラス、グラフのプレビューを確認して承認してください。ECU は書き込み可能な既存フォルダであることを確認し、`BP_` で始まる承認済みの名前をそのまま使います。同名のアセットがあれば上書きせずに停止します。`/ecu:blueprint` は既定では読み取り専用で診断します。既存の Actor Blueprint の編集も、別途依頼とプレビュー後の承認が必要で、指定範囲 1 か所に限ります。既存の参照を維持し、ゲームプレイは原則 C++ で実装します。Blueprint に新たな C++ API は公開しません。

**Grok Build ではどのターゲットを選びますか？**

Grok Build のエディタまたは Cursor には `cursor`、Grok Build のターミナルには `grok` を指定してください。

**ビルド結果はどこに保存されますか？**

次のセッションで入出力の検証が済むまで `Saved/ECU/BuildResult.json` を残してください。既定のビルドプレビューでは、結果ファイルも起動スクリプトも作成されません。

<a name="contribute"></a>

## コントリビューションとサポート

翻訳の修正は `dev` ブランチ宛てに送ってください。コマンドや識別子は変更せず、使用したクライアントと確認した手順を明記してください。報告を共有する前に個人のパスやプロジェクト情報を伏せてください。セキュリティ上の問題は非公開でご報告ください。

[開発への参加](../../CONTRIBUTING.md#your-first-pull-request) · [脆弱性の報告](../../SECURITY.md) · [GitHub Issues](https://github.com/mrbusysky/ecu/issues/new/choose)

MIT ライセンスの独立したプロジェクトです。Epic Games および Anthropic との提携関係はありません。 [MIT](../../LICENSE)
