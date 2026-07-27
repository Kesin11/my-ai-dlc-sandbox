# ドリフトレポート — GitHub Actions Workflow Run Analyzer CLI

> `operation/observability-setup/dashboards.md`、
> `operation/observability-setup/alarms.md`、
> `operation/observability-setup/slo-config.md`、
> `operation/deployment-execution/deployment-log.md`、
> `operation/performance-validation/load-test-results.md`、
> `operation/incident-response/incident-plan.md` を参照。

## 立場: 検出すべきインフラドリフトは存在しない (Q3 = A)

`environment-inventory.md` において、本プロジェクトにはクラウド環境やプロビ
ジョニング済みのインフラが一切存在しないことがすでに確認済みである — AWS
Configのレコーダーも、CloudFormation/CDKスタックも、IAMポリシーのベースライ
ンもない。ドリフト検出とは、稼働中環境の実際の設定を、コードとして宣言され
たベースラインと比較するものである。環境がプロビジョニングされていない以上、
比較対象は存在せず、ドリフトが発生することもあり得ない。

## 依存関係ドリフトチェックは追加しない

依存関係バージョンのドリフトチェック(インストール済みの`package.json`の
バージョンを、Construction時に当初指定されたものと比較する)についても検討
したが、本ステージの対象範囲外として見送った — この懸念事項はすでに本プロ
ジェクトのDependabotアラートのベースラインでカバーされており
(`project.md`のMandatedセクション: 「依存関係の脆弱性スキャンを常に実行する
こと... リポジトリ上でDependabotアラートを有効化する」)、`ci-pipeline`で組
み込み済みであり、ここで再実装するものではない。
