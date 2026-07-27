# ログクエリ — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md` を参照する。
> `monitoring-design.md`/`infrastructure-services.md` は存在しない —
> ローカルでクラウドを利用しないCLIにはCloudWatch Logsのグループが
> 存在しない（`environment-inventory.md`）。

## 立場: CloudWatch Logs Insightsなし

このツールには集約型のログ集約サービスが存在しない。既存の2つの手段が
「自分のログを検索したい」というニーズを既にカバーしている
（Q3、議論を経て解決 — 元の2択の回答セットにDuckDB UIが追加された）:

## 1. GitHub Actionsの実行ログ（プロセスのstdout/stderr）

このツールがGitHub Actionsワークフロー内のステップとして実行される場合
（`deployment-log.md`が文書化する利用コンテキスト、および`project.md`の
「このツールはGitHub Actions自体の内部で実行されることが想定されている」
という注記）、`console.log`/`console.error`の各行と`Collector`の
`onProgress`出力は、そのステップ自身のキャプチャ済みログに記録され、
リポジトリの標準的なGitHub Actionsログ保持設定に従って保持される。
このプロジェクトでは追加のログ転送、ログ群、保持ポリシーは一切設定
されない — GitHub Actions自体のログキャプチャがクエリ対象となり、
ここでの変更なしにGitHub ActionsのUI/API経由で既にタイムスタンプ付きで
検索可能である。

## 2. DuckDB UI — 保存データに対するアドホッククエリ

DuckDBには組み込みのWebベースSQLノートブックが付属している:
`duckdb <path-to-file>.duckdb -ui`を実行する（またはファイルに接続した
任意のDuckDBセッションから`CALL start_ui();`を実行する）ことで、
プロジェクト自身の`.duckdb`ファイル — `WorkflowRunRepository`が読み書き
する同一のファイル（`workflow-run-repository.ts`）— に対するローカルの
ブラウザUIが開く。これにより、ユーザーは保存された生の`workflow_runs`
テーブルに対して直接SQLアクセスできるようになり、`html-report.ts`が
既に計算している4つの固定集計値を超えて — 例えばアドホックなフィルタ、
一回限りのグルーピング、あるいは生成されたレポートには表示されない特定
実行のジョブ/ステップのタイミングデータの探索などが可能になる。

- このプロジェクトはこれを有効にするために新たな成果物やコードを一切
  追加していない — `package.json`（`tech-stack-decisions.md`）に既に
  宣言されている`duckdb`依存関係の既存機能である。
- 使い方はここに文書化されている（将来のドキュメント整備の際に
  `README.md`にも追加すべきである）: `duckdb <path-to-file>.duckdb -ui`
  を実行し、`workflow_runs`テーブルに直接クエリする。
- これは`dashboards.md`が扱う生成済みHTMLレポートを補完するものであり、
  置き換えるものではない: HTMLレポートは固定/反復可能なビューであり、
  DuckDB UIはアドホック/探索的なビューである。

## 明示的にスコープ外

外部システム（CloudWatch、Datadogなど）へのログ転送は一切行わず、
構造化JSONログ形式への変更（`dashboards.md`でQ1が「既存のシグナルで
十分」と解決済み）も行わない。また、GitHub Actionsとユーザー自身の
ローカルマシンが既に適用しているもの以上のログ保持ポリシーも存在しない。
