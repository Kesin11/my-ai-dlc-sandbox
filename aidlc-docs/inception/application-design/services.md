# サービス定義

## サービス層の役割

サービス層（`src/services/`）はインフラ層とドメイン層を橋渡しするオーケストレーターです。
CLIコマンドハンドラーはサービスのみに依存し、インフラ・ドメインに直接依存しません。

---

## FetchService

**責務**: GitHub ActionsデータをAPIから取得し、DuckDBに永続化する

### オーケストレーションフロー
```
FetchCommandOptions
  → GitHubApiClient.fetchWorkflowRuns()    // GitHub APIからデータ取得
  → DuckDbStore.initialize()               // DB初期化（未作成なら作成）
  → DuckDbStore.upsertWorkflowRuns()       // データ保存（重複スキップ）
  → FetchResult（取得件数・保存件数）
```

### エラー処理（neverthrow）
- `GitHubApiError` → `AppError.fetch` にマップ
- `DuckDbError` → `AppError.storage` にマップ
- CLIハンドラーで `AppError` を受け取り、ユーザー向けメッセージに変換

---

## ReportService

**責務**: DuckDBから集計データを取得し、フォーマットされたレポートを返す

### オーケストレーションフロー
```
ReportCommandOptions
  → DuckDbStore.initialize()               // DB接続
  → DuckDbStore.queryWorkflowRuns()        // 条件付きデータ取得
  → AggregationEngine.aggregate()          // 日ごとの集計（純粋関数）
  → ReportFormatter.formatText/Json()      // 出力フォーマット（純粋関数）
  → ReportOutput
```

### エラー処理（neverthrow）
- `DuckDbError` → `AppError.storage` にマップ
- DBファイルが存在しない場合は `AppError.notFound` として処理

---

## UiService

**責務**: DuckDB UIのローカルWebサーバーをDuckDBプロセスとして起動する

### オーケストレーションフロー
```
UiCommandOptions
  → DBファイルの存在確認
  → DuckDB UI拡張のインストール確認（INSTALL ui; LOAD ui;）
  → CALL start_ui() でブラウザを起動
```

### エラー処理（neverthrow）
- DBファイルが存在しない場合 → `AppError.notFound`
- DuckDB UI拡張が利用できない場合 → `AppError.unavailable`（インストール手順を案内）
