# トレーシング設定 — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-design/reliability-design.md`、
> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md` を参照する。
> `monitoring-design.md`/`infrastructure-services.md` は存在しない —
> ローカルでクラウドを利用しないCLIにはX-Ray（または同等の）サービスが
> 存在しない。

## Q4 = A: 分散トレーシングなし

`logical-components.md`のQ3 = Aは既に単一障害ドメインを確立している —
プロセス全体が1つの被害範囲であり、コンポーネント単位の分離は存在しない。
外部への呼び出しは、`Collector`（`security-design.md`のインポート境界に
より`@octokit`をインポートすることが許されている唯一のコンポーネント）
が直接行う逐次的な`@octokit`のHTTPリクエストのみであり、その後にローカル
かつプロセス内でのDuckDB読み書きと、生成レポートのためのローカルファイル
書き込みが続く。第2のサービスも、メッセージキューも、トレースが相関を
とるべきプロセス間境界も存在しない。

## リクエストID相関（Q4 = B）を却下した理由

`collect → store → report`を相関させるリクエストIDは検討されたが却下
された: この3つのステップは既に1回のプロセス呼び出し内で、1つのコール
スタック上で、並行性もプロセス間の受け渡しもなく逐次的に実行される —
`reliability-design.md`の「単一障害ドメイン」という立場は、相関IDが
明確化するものは何もなく、プロセス自身の単一かつ線形な実行が既に終了
コードとエラーメッセージだけで十分に明らかにしていることを意味する。

## 見直しトリガー

このツールの将来のバージョンで分散コンポーネント（スケジュール実行される
サービス、Webhookレシーバー、複数の協調プロセスなど）が追加される場合は、
その時点のNFR設計ステージでトレーシングを再検討すべきであり、ここで
先取りして後付けすべきではない。
