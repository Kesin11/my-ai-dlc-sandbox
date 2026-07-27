# エスカレーションマトリクス — GitHub Actions Workflow Run Analyzer CLI

> `operation/observability-setup/dashboards.md`、
> `operation/observability-setup/alarms.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md` を参照。
> `deployment-architecture.md`は存在しない — `infrastructure-design`は
> 自己スキップした(クラウド/AWSインフラなしのため)。

## Q2 = A: 明示的に対象外

本ツールには、オンコールのローテーションも、深刻度レベル別のエスカレー
ションパスも、通知チャネルも存在しない。`alarms.md`ではすでに「SNSルー
ティングなし、オンコールのページングなし」と文書化されており、`team.md`
も、これがマルチサービス構成を持たない単一パッケージのCLIであり、
README記載のローカル/内部利用向けインストール以上の配布計画がないことを
確認している。エスカレーションマトリクスは、深刻度レベルと対応チーム間の
パスをモデル化するものだが、どちらもここには存在しない。したがって本ドキュ
メントは、実体のない深刻度レベル、応答時間SLA、担当者ロールを捏造する
のではなく、その旨を明示的に記録する。

## この種のツールでエスカレーションの代わりとなるもの

- 失敗した実行は、それを実行したのと同じ開発者自身が、`runbooks.md`を
  使って診断・解決する。
- ランブックの項目で解決しない場合、自然な次のステップは本リポジトリに
  対してissueを起票することである(一般的なOSS/内部のバグ報告フロー)—
  ページングによるエスカレーションではない。

深刻度レベル、応答時間の目標、名指しのオンコール担当者は、本ステージでは
一切定義されない。
