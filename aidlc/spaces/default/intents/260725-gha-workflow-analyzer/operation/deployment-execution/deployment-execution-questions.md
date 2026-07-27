# デプロイ実行に関する質問 — GitHub Actions Workflow Run Analyzer CLI

> `operation/deployment-pipeline/{cd-config,deployment-strategy}.md`、
> `operation/environment-provisioning/environment-inventory.md`、
> `construction/build-and-test/build-test-results.md` を参照。CDパイプライン
> もプロビジョニング済み環境も存在しない(前段の両ステージともこのローカル
> 専用CLIについて「該当なし」と記録済み) — ここでの「デプロイ」とは
> `deployment-strategy.md` に定められたローカルインストール手順を指す。

## Q1: デプロイ前チェックはすべて通過しているか?

A) はい — `build-test-results.md` にてビルド/型チェック/リント済み、かつ
   24/24件のテストが通過していることが既に示されている。本ステージでは
   クリーンな再ビルドと、CLIのローカルインストール手順の手動スモークテスト
   によって改めて再検証を行う(サーバーなし、実際のGitHub APIへのライブ
   呼び出しなし — `collect`/`report`のエラーパスと`--help`を、実トークン
   なしで、`deployment-strategy.md`に記載のインストール手順と一致する形で
   検証する)
B) いいえ — まず`build-and-test`を再実行する

[回答]: A) はい — クリーンな再ビルドとローカルスモークテストで再検証する

## Q2: データベースのマイグレーションは必要か?

A) いいえ — DuckDBのスキーマは`WorkflowRunRepository`によって初回利用時に
   冪等的に作成される(`code-summary.md`によれば`CREATE TABLE IF NOT EXISTS`)。
   別途マイグレーションのステップは存在せず、マイグレーション対象となる
   既存の本番データベースも存在しない(グリーンフィールドであり、過去の
   デプロイもない)
B) はい — 先にマイグレーションスクリプトを実行する必要がある

[回答]: A) いいえ — スキーマは初回利用時に冪等的に作成され、マイグレーション
ステップは存在しない

## Q3: デプロイウィンドウはどのように定めるか?

A) 該当なし — ウィンドウのスケジュールが必要な共有/本番デプロイは存在しない。
   各ユーザーは任意のタイミングでローカルにCLIをビルド・実行するだけである
B) 特定のウィンドウが適用される

[回答]: A) 該当なし — 共有デプロイは存在しない
