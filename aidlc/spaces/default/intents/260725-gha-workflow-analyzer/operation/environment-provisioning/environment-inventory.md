# 環境インベントリ — GitHub Actions Workflow Run Analyzer CLI

> 出典: `environment-provisioning-questions.md`(Q1 = A)。
> `operation/deployment-pipeline/cd-config.md`を参照。

## インベントリ: クラウド環境なし

本プロジェクトにはインベントリ化すべきAWS(あるいは他のクラウド)環境は
存在しない。`application-design/services.md`のQ8 = Aにて、このローカル専用
CLIについて「AWSも他のクラウドサービスも使用しない」ことが既に確立されており、
その結果`infrastructure-design`は自己スキップし、`deployment-pipeline/cd-config.md`
にてそのような環境へデプロイするCDパイプラインが存在しないことが確認済み
である。

| 環境 | 状態 |
|---|---|
| Development | エンドユーザー自身のローカルマシン — プロビジョニング/管理された環境ではない |
| Staging | 該当なし — staging層は存在しない(`org.md`のマルチ環境ガイダンスは適用されない。`team.md`はマルチサービストポロジーを持たない単一パッケージのCLIであることを確認済み) |
| Production | 該当なし — ホスティングされた本番環境は存在しない |

本プロジェクトにはVPC、サブネット、セキュリティグループ、NACL、
Secrets Managerのエントリ、Parameter Storeのエントリ、あるいは
クロスアカウント/クロスVPCの接続性は一切存在しない。
