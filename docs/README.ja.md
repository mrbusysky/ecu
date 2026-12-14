# Unreal Engine 5.9 向け ECU クイックスタート

[English](../README.md#quick-start) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · **日本語**

ECU（Engine Control Unit）を使うと、AI コーディングエージェントと一緒に、Unreal Engine 5.9 の C++ プラグインやゲームプレイコードの実装計画を立て、ビルド、テスト、レビューを行えます。ここでは導入手順を紹介します。詳しくは[英語版のドキュメント](../README.md)をご覧ください。

## 1. ECU をインストールする

Node.js 22 以降と npm が必要です。C++ をビルドする場合は、お使いの Unreal Engine のバージョンに対応したビルドツールも用意してください。

```sh
npx @mrbusysky/ecu@latest setup
```

使用するクライアントを選び、インストール先を確認してから実行します。Claude Code、Codex、Antigravity では ECU が管理するプラグインを使います。ほかの 18 クライアントではポータブルスキルを利用できます。既存の設定を残してクライアントを追加する場合は、`install --target` を使ってください。

## 2. インストールを確認する

クライアントを再起動し、Unreal プロジェクトを開いて、次の診断コマンドを実行してください。

| クライアント | コマンド |
| --- | --- |
| Claude Code | `/ecu:doctor` |
| Codex | `$ecu:doctor` |
| Antigravity | `/ecu-doctor` |

ポータブルスキルを使う場合は、エージェントに `ecu-doctor` の実行を依頼してください。Unreal MCP への接続は別途設定します。

## 3. 作業を依頼してみる

> どのマテリアルからも参照されていないテクスチャを一覧表示する項目を「ツール」メニューに追加したいです。変更するファイルとテスト方法を含む実装計画を提案してください。承認するまではファイルを編集しないでください。

[対応クライアント](../README.md#supported-clients) · [インストール](installation.md) · [トラブルシューティング](troubleshooting.md)

翻訳の修正は、使用したクライアント名を添えて、[`dev` ブランチ宛てのプルリクエスト](../CONTRIBUTING.md#your-first-pull-request)でお送りください。
