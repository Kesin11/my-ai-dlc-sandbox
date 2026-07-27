# ダッシュボード — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md` を参照する。
> このステージの`monitoring-design.md`および`infrastructure-services.md`の
> 入力は存在しない: `infrastructure-design`（3.4）はこのインテントで自己
> スキップされた（`application-design/services.md` Q8 = A — クラウド/AWS
> インフラは適用されない）ため、CloudWatch名前空間もホスティング環境も
> 監視/インフラ設計も参照するものが存在しない。確定した「クラウド環境なし」
> のインベントリについては
> `operation/environment-provisioning/environment-inventory.md`を参照。

## 立場: CloudWatch（または同等の）ダッシュボードなし

これはローカルでオンデマンドかつ単発呼び出しのCLIであり、長時間稼働する
プロセスもサーバーコンポーネントも存在しない（`reliability-design.md`:
「ヘルスチェック対象となる長時間稼働プロセスがない」；`security-design.md`:
「サーバーなし、クッキーなし、ユーザーセッションなし」）。CloudWatchダッシュ
ボードがポーリングする対象が存在せず、構築したところで実在しないインフラを
監視することになってしまう。

## ダッシュボードの代替として機能するもの（Q3 = A、議論を経て解決）

このプロジェクトが既に生成している2つの成果物がダッシュボードの代替となる:

1. **生成されるHTMLレポート**（`html-report.ts`、4つの固定レポート集計値を
   レンダリングするchart.jsダッシュボードグリッド — `performance-design.md`の
   集計計算の再掲を参照）。これは**固定集計ビュー**であり、`report`が生成
   時点で計算した内容を視覚的に配置したものである。これは「収集された実行に
   何が起きたか」に答えるものであり、CloudWatchダッシュボードが「サービスが
   今何をしているか」に答えるのと同じ役割を、稼働中のサービスに対して
   リフレッシュする対象がないため、オンデマンド生成という形で果たす。
2. **DuckDB UI**（アドホッククエリの代替については`log-queries.md`を参照）
   — 固定のHTMLレポートが表面化していない事項については、ユーザーが保存
   された`.duckdb`ファイルに直接クエリを実行する。

新たなダッシュボード成果物は構築されない。両者は、「今何が起きているかを
どう確認するか」に対するこのツールの既存の答えとしてここに文書化される。

## ゴールデンシグナル（Q1 = A）

`code-summary.md`の既存の計装をこのプロジェクトのゴールデンシグナルとして
形式化したもの — 新たな計装は追加しない:

| シグナル | 出所 | 何を示すか |
|---|---|---|
| 終了コード | `src/cli/exit-code.ts`（`Success=0, Usage=1, ApiError=2, StorageError=3, ReportError=4`） | 呼び出しがどの失敗カテゴリ（あれば）で終了したかを示す — このツールの主要な機械可読シグナルであり、このツールを呼び出したCIステップやシェルスクリプトが直接消費する |
| 進捗 | `Collector`の`onProgress({ page, runningCount })`コールバック（`collector.ts`） | `collect`実行中のページ単位の収集進捗を、呼び出し元のターミナル/CIログに出力する |

いずれも既に実装済みであり、このステージでは解決済みのQ1の回答どおり、
新規に何かを追加するのではなく文書化するのみである。
