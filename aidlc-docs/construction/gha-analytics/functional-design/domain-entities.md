# ドメインエンティティ定義 — gha-analytics

## TypeScript 型定義

```typescript
// GitHub APIから取得した生データ（infra層の内部表現）
type WorkflowRun = {
  id: number               // GitHub Actions Run ID（主キー）
  repo: string             // "owner/repo" 形式
  workflowName: string     // ワークフロー名
  status: 'success' | 'failure' | 'cancelled'
  durationMs: number       // 実行時間（ミリ秒）= completed_at - created_at
  createdAt: Date          // UTC タイムスタンプ（GitHub APIの created_at）
}

// DuckDB集計結果（domain層の出力）
type DailyAggregation = {
  date: string             // "YYYY-MM-DD"（ローカルタイムゾーン基準）
  workflowName: string
  medianDurationMs: number // 中央値（DuckDB PERCENTILE_CONT(0.5)）
  p95DurationMs: number    // p95（DuckDB PERCENTILE_CONT(0.95)）
  maxDurationMs: number    // 最大値
  successRate: number      // 0.0 〜 1.0（success / total）
  totalRuns: number
  successCount: number
  failureCount: number
  cancelledCount: number
}

// CLI コマンド引数型
type FetchCommandOptions = {
  repo: string             // "owner/repo"（必須）
  workflow?: string        // ワークフロー名フィルター（省略時は全ワークフロー）
  since?: Date             // 取得開始日（省略時は全履歴）
  dbPath: string           // デフォルト: "./gha-analytics.db"
}

type ReportCommandOptions = {
  dbPath: string
  workflow?: string
  from?: Date              // 省略時: 3日前
  to?: Date                // 省略時: 今日
  format: 'html' | 'json'
  outputPath?: string      // 省略時: stdout
}

type UiCommandOptions = {
  dbPath: string
}

// アプリケーションエラー型（neverthrow）
type GitHubApiError = {
  type: 'auth' | 'rateLimit' | 'notFound' | 'network'
  message: string
}
type DuckDbError = {
  type: 'init' | 'query' | 'write' | 'notFound'
  message: string
}
type AppError =
  | { kind: 'fetch';       cause: GitHubApiError }
  | { kind: 'storage';     cause: DuckDbError }
  | { kind: 'notFound';    message: string }
  | { kind: 'unavailable'; message: string }

// レポート出力
type ReportOutput = {
  content: string
  format: 'html' | 'json'
}

// fetch 結果サマリー
type FetchResult = {
  fetchedCount: number     // GitHub APIから取得した件数
  savedCount: number       // DuckDBに保存（上書き含む）した件数
}
```

---

## DuckDB スキーマ

```sql
CREATE TABLE IF NOT EXISTS workflow_runs (
  id            BIGINT PRIMARY KEY,
  repo          VARCHAR     NOT NULL,
  workflow_name VARCHAR     NOT NULL,
  status        VARCHAR     NOT NULL,  -- 'success' | 'failure' | 'cancelled'
  duration_ms   BIGINT      NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL
);

-- 検索パフォーマンス向上用インデックス
CREATE INDEX IF NOT EXISTS idx_workflow_runs_repo_created
  ON workflow_runs (repo, created_at);

CREATE INDEX IF NOT EXISTS idx_workflow_runs_workflow
  ON workflow_runs (workflow_name);
```

### スキーマ設計の注意点
- `id` は GitHub Actions の Run ID（グローバル一意）を主キーとして使用
- `status` は GitHub API の `conclusion` フィールドをマッピング（下記参照）
- `created_at` は UTC の `TIMESTAMPTZ` で保存し、集計時にローカルTZへ変換
- `duration_ms` は `completed_at - created_at`（ミリ秒整数）

### GitHub API `conclusion` → `status` マッピング
| GitHub conclusion | 格納 status |
|---|---|
| `success` | `'success'` |
| `failure` | `'failure'` |
| `timed_out` | `'failure'` |
| `cancelled` | `'cancelled'` |
| `skipped` | `'cancelled'` |
| `neutral` | `'success'` |
| それ以外 / `null` | スキップ（未完了runは格納しない） |
