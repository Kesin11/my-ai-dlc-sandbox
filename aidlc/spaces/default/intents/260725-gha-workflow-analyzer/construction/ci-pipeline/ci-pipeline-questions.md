# CIパイプラインに関する質問 — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/code-generation/code-summary.md`、
> `construction/build-and-test/{build-and-test-summary,build-test-results}.md` を参照する。
> このリポジトリには `.github/workflows/` はまだ存在しない — グリーンフィールドのCIセットアップ。

## Q1: CIツール

A) GitHub Actions — リポジトリはすでにGitHubでホストされており、新たな外部CIアカウント／サービスは不要で、
   自身の対象データがまさにGitHub Actionsのデータであるツールにとって自然な選択
B) CodeBuild/CodePipeline（AWSネイティブ）
C) Jenkins
D) 今のところCIは不要 — ローカルでのビルド／テストのみ

[回答]: D) 今のところCIは不要 — ローカルでのビルド／テストのみ

## Q2: パイプラインがトリガーすべきブランチ戦略

A) この意図に関する `project.md` の記録された上書きに従う: `main` ではなくこの意図のベース／マージブランチである
   `aidlc_v2` に対するPR/pushトリガー — `org.md` のトランクベースのデフォルトは、すでに記録されている明示的な
   人間による上書きによってここでは置き換えられている
B) `main` のみに対してトリガーする（意図レベルのブランチ上書きを無視する）
C) `aidlc_v2` と `main` の両方に対してトリガーする

[回答]: A) `project.md` の記録された上書きに従う — `aidlc_v2`（CIが設定される時のために今記録しておく。Q1により
現時点ではCIは実行されない）

## Q3: マージ前に必要な品質ゲート

A) ビルド（`tsc`）＋型チェック（`tsc --noEmit`）＋リント（`biome check`）＋ユニットテスト（`vitest run`）— これら4つは
   `build-test-results.md` によればすでにローカルですべて通過している。1つの必須CIジョブとして配線し、いずれかが
   失敗した場合はブロックする（`org.md` の「リント失敗はPRをブロックする」と、このプロジェクトの最小テスト戦略の
   下限に基づく）
B) Aと同様に加えて、カバレッジ率のゲートを追加する
C) テストのみ（リント／型チェックは別ゲートとしない）

[回答]: A) ビルド＋型チェック＋リント＋ユニットテスト — これら4つは `build-test-results.md` によればすでにローカル
ですべて通過している。CIが配線されるときの必須セットとして、またそれまでの間の手動プッシュ前チェックリストとして
記録する

## Q4: アーティファクトリポジトリ

A) なし — 本ステージではパッケージの公開／配布は行わない
   （`team.md` のデプロイメントセクション: ローカル／社内利用のみ、`npm publish` なし、GitHub Releasesなし）。
   CIジョブの唯一のアーティファクトは成功／失敗ステータスである
B) ビルドアーティファクト（例: `dist/` のtarball）をレジストリに公開せずGitHub Actionsワークフローの
   アーティファクトとして公開する
C) npmレジストリに公開する

[回答]: A) なし — 本ステージでは公開／配布は行わない
（`team.md` のデプロイメントセクション）
