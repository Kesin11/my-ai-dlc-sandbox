# デプロイ戦略 — GitHub Actions Workflow Run Analyzer CLI

> `construction/ci-pipeline/ci-config.md`、`deployment-pipeline-questions.md`のQ1を参照。

## 戦略: ローカルインストール、デプロイ先なし

Blue/Green、カナリア、ローリングデプロイといった戦略を定義する必要はない
— これらの戦略は、稼働中のサーバーインスタンス間でライブトラフィックを
切り替える際のリスクを管理するために存在するものであり、本ツールには
稼働中のサーバーインスタンスが存在しない(`team.md`のDeploymentセクション、
`application-design/services.md`のQ8 = A)。本ツールにおける「デプロイ」とは
以下の手順である:

```
git clone <repo>
npm install
npm run build
node dist/cli/index.js collect --repo owner/repo
node dist/cli/index.js report --repo owner/repo
```

これは`README.md`(`code-generation`のStep 12で生成)に全文が記載されている。

## 環境昇格

dev → staging → prodという昇格マトリクスは適用されない — 「環境」は
ユーザー自身のローカルマシンただ1つである。`org.md`のDeploymentセクションの
「複数環境を必要とするプロジェクトの場合のみ」staging/production環境層が
必要になるという注記は、ここでは適用されない。

## 本番環境向けの承認フロー

該当なし — 本番環境は存在しない。本インテントが対象とするブランチ
(`project.md`に記録された上書きにより`aidlc_v2`)へのマージは、
`construction/ci-pipeline/quality-gates.md`の品質チェックによってゲート
されており、CIパイプラインが追加されるまでは手動で実行される — これが
現時点で本プロジェクトが持つ唯一の「昇格ゲート」である。

## フィーチャーフラグ

該当なし。ライブのユーザーベースを持たず、単一バイナリのローカルCLIに
対して段階的に変更をロールアウトするための機能フラグサービス
(CloudWatch EvidentlyやAppConfigなど)は必要とされない。
