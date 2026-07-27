# デプロイログ — GitHub Actions Workflow Run Analyzer CLI

> `operation/deployment-pipeline/{cd-config,deployment-strategy}.md`、
> `operation/environment-provisioning/environment-inventory.md` を参照。
> CDパイプラインもホスティング環境も存在しない — ここでの「デプロイ」とは
> `deployment-strategy.md`に記載されたローカルインストール手順であり、
> それを実行し、本プロジェクトにおけるデプロイ実行の等価物として以下に
> ログとして記録する。

## 実行: ローカルビルド+インストール手順(2026-07-26)

```
$ npm run build
> ghworkflow@0.1.0 build
> tsc -p tsconfig.json
```
クリーンなコンパイル、出力なし — `build-and-test`での先の検証結果と一致する。
これは以下のスモークテストの直前に実施した新規ビルドであることをここで
改めて確認するものであり(前段ステージの古い`dist/`を再利用していない)。

## データベースマイグレーションは実行されていない(Q2 = A)

`WorkflowRunRepository`のスキーマは初回利用時に冪等的に作成される
(`CREATE TABLE IF NOT EXISTS`) — 実行すべき別途のマイグレーションスクリプトは
存在せず、このグリーンフィールドプロジェクトにはマイグレーション対象となる
過去の本番データベースも存在しない。`code-summary.md`/`workflow-run-repository.ts`
と突き合わせて確認済み。該当しないためマイグレーションログは生成されていない。

## デプロイウィンドウ: 該当なし(Q3 = A)

スケジュールすべき共有/本番デプロイは存在しない。この実行はOperationフェーズの
ワークフローの一部としてオンデマンドで行われた。
