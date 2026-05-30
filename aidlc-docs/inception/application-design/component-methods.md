# コンポーネントメソッド定義

> **注記**: 詳細なビジネスルール（p95算出アルゴリズム、重複検出ロジック等）は
> Functional Design（CONSTRUCTION フェーズ）で定義します。

---

## CliApp

```typescript
// commander.js プログラムを構築して返す
buildProgram(): Command

// CLIを実行する（process.argv を受け取る）
run(argv: string[]): Promise<void>
```

---

## FetchService

```typescript
// 指定リポジトリのGitHub Actionsデータを取得してDuckDBに保存する
run(options: FetchCommandOptions): ResultAsync<FetchResult, AppError>

// FetchCommandOptions
// {
//   repo: string           // "owner/repo" 形式
//   workflow?: string      // ワークフロー名（省略時は全ワークフロー）
//   since?: Date           // 取得開始日（省略時はデフォルト期間）
//   dbPath: string         // DuckDBファイルパス
// }
```

---

## ReportService

```typescript
// 集計レポートを生成して返す
run(options: ReportCommandOptions): ResultAsync<ReportOutput, AppError>

// ReportCommandOptions
// {
//   dbPath: string         // DuckDBファイルパス
//   workflow?: string      // ワークフロー名フィルター
//   from?: Date            // 集計開始日
//   to?: Date              // 集計終了日
//   format: 'text' | 'json'
//   outputPath?: string    // ファイル出力先（省略時はstdout）
// }

// ReportOutput
// {
//   content: string        // テキストまたはJSON文字列
//   format: 'text' | 'json'
// }
```

---

## UiService

```typescript
// DuckDB UIをブラウザで起動する
launch(options: UiCommandOptions): ResultAsync<void, AppError>

// UiCommandOptions
// {
//   dbPath: string         // DuckDBファイルパス
// }
```

---

## GitHubApiClient

```typescript
// ワークフロー実行一覧を取得する（ページネーション込み）
fetchWorkflowRuns(
  repo: string,
  options: FetchRunsOptions
): ResultAsync<WorkflowRun[], GitHubApiError>

// FetchRunsOptions
// {
//   workflow?: string      // ワークフロー名（省略時は全ワークフロー）
//   since?: Date
// }

// WorkflowRun（取得するフィールド）
// {
//   id: number
//   workflowName: string
//   status: 'success' | 'failure' | 'cancelled'
//   durationMs: number     // 実行時間（ミリ秒）
//   createdAt: Date
//   repo: string
// }
```

---

## DuckDbStore

```typescript
// DBファイルを開きスキーマを初期化する
initialize(dbPath: string): ResultAsync<void, DuckDbError>

// ワークフロー実行データをupsertする（id重複は無視）
upsertWorkflowRuns(runs: WorkflowRun[]): ResultAsync<void, DuckDbError>

// 日付範囲・ワークフロー名でワークフロー実行データを取得する
queryWorkflowRuns(options: QueryOptions): ResultAsync<WorkflowRun[], DuckDbError>

// DBファイルのパスを返す
getDbPath(): string

// 接続を閉じる
close(): ResultAsync<void, DuckDbError>
```

---

## AggregationEngine

```typescript
// ワークフロー実行データを日ごとに集計する
aggregate(runs: WorkflowRun[]): DailyAggregation[]

// DailyAggregation
// {
//   date: string           // "YYYY-MM-DD"
//   workflowName: string
//   medianDurationMs: number
//   p95DurationMs: number
//   maxDurationMs: number
//   successRate: number    // 0.0 〜 1.0
//   totalRuns: number
//   successCount: number
//   failureCount: number
//   cancelledCount: number
// }
```

---

## ReportFormatter

```typescript
// Chart.jsをインライン埋め込みしたグラフ付きHTMLを生成する（単一ファイル）
formatHtml(aggregations: DailyAggregation[], chartJsSource: string): string

// JSON文字列にフォーマットする
formatJson(aggregations: DailyAggregation[]): string
```
