# コスト分析 — GitHub Actions Workflow Run Analyzer CLI

> `operation/observability-setup/dashboards.md`、
> `operation/observability-setup/alarms.md`、
> `operation/observability-setup/slo-config.md`、
> `operation/deployment-execution/deployment-log.md`、
> `operation/performance-validation/load-test-results.md`、
> `operation/incident-response/incident-plan.md` を参照。

## 立場: 分析対象となるAWSコストは存在しない (Q2 = A)

`environment-inventory.md` において、本プロジェクトにはAWSやその他のクラウド
環境が一切存在しないことがすでに確認済みである — コンピュートも、マネージド
データベースも、Secrets Managerもない。AWS Cost Explorerの請求も、Trusted
Advisorの推奨事項も存在せず、分析すべきコスト最適化の機会もない。そもそも
課金対象となるクラウドリソースが存在しないためである。

## 一つだけ隣接する、範囲外の考慮事項

もしこのツールがGitHub Actionsワークフロー内の1ステップとして実行される場合
(`project.md`に記載のこの想定利用パターン)、その実行は*呼び出し元*ワーク
フロー自身のGitHub Actions課金対象の実行時間を消費する。そのコストは、この
ツールをどのリポジトリのワークフローがどの頻度で実行するかに完全に依存する
— それは呼び出し元ワークフローの設定判断であり、本プロジェクト自身のコスト
分析が制御すべき、あるいは変更を推奨すべき事項ではない。

## コスト最適化の推奨事項は作成しない

上記の内容と整合して、本ステージではインフラのサイジング見直しやコスト削減の
推奨事項を一切作成しない — サイジングを見直すべきインフラ自体が存在しない
ためである。
