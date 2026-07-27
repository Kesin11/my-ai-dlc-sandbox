# アラーム — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md` を参照する。
> `monitoring-design.md`/`infrastructure-services.md` は存在しない —
> `infrastructure-design` は自己スキップされた（`application-design/services.md`
> のQ8 = Aにより、クラウド/AWSインフラは対象外）。

## 立場: CloudWatchアラームなし、SNSルーティングなし、オンコール呼び出しなし

アラームは、**稼働中の**サービスが劣化した際に人間を呼び出すために存在する。
このツールには稼働中のサービスが存在しない。ツールは起動して1回の
`collect`または`report`呼び出しを行い、終了する
（`reliability-design.md`のLifecycle参照）。呼び出しの合間に「稼働中」の
状態がなくアラーム対象にできず、ローカル開発者向けCLIにはオンコール
ローテーションも存在しない。

## このツールにおいてアラートに代わるもの

このツール自身の終了コード（`dashboards.md`のゴールデンシグナル表を参照）が、
フリート全体ではなく単一の呼び出し単位でスコープされたアラート機構そのものである:

- 非ゼロの終了コード（`Usage=1`、`ApiError=2`、`StorageError=3`、
  `ReportError=4`）自体が「アラート」であり、このツールを呼び出した対象
  （開発者のシェル、あるいはCIジョブのステップ）に対して同期的に表出される。
- このツールがGitHub Actionsワークフロー内のステップとして呼び出される場合
  （`deployment-log.md`が文書化するデプロイ対象）、非ゼロの終了コードは
  そのステップをネイティブに失敗させる — GitHub Actions自体のジョブ失敗通知
  （呼び出し元ワークフローにEメール/Slack連携が設定されていればそれ）が
  アラーム通知の等価物となる。そのルーティングは呼び出し元ワークフロー自身の
  設定に属するものであり、このツールの責務ではない。
- `security-design.md`の固定メッセージテンプレートパターンにより、失敗の
  エラーメッセージは資格情報を漏らすことなく失敗カテゴリを名指しする
  ようになっている — そのため「アラーム」を表出するもの（CIログ、
  ターミナル）はそのまま直接見ても安全である。

`slo-config.md`と整合し（Q2 = A: このツールにSLO/SLIは定義されていない）、
SLO由来のバーンレートアラートも存在しない。
