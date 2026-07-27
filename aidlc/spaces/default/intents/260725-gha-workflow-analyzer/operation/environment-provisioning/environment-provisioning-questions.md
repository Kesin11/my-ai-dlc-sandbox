# 環境プロビジョニングに関する質問 — GitHub Actions Workflow Run Analyzer CLI

> `operation/deployment-pipeline/cd-config.md`を参照。
> `deployment-architecture.md`/`infrastructure-services.md`は存在しない —
> `infrastructure-design`(3.4)は本インテントを自己スキップした
> (`application-design/services.md`のQ8 = A: クラウド/AWSインフラは
> 適用されない)。`cd-config.md`にてCDパイプラインも構築されていないことが
> 確認済みである。

## Q1: 本プロジェクトにプロビジョニングまたは検証すべきAWS環境は存在するか?

A) いいえ — これはいかなる種類のクラウドインフラ(VPCなし、コンピュート
   なし、マネージドデータベースなし、Secrets Managerなし)も持たない、
   ローカル専用のCLIツールである。「環境」とはエンドユーザー自身のマシンの
   ことである。
B) はい — 他所に存在するインフラ設計に従い、AWS環境をプロビジョニング/
   検証する

[回答]: A) いいえ — このローカル専用CLIにはクラウドインフラは存在しない。
プロビジョニングまたは検証すべきものはない
