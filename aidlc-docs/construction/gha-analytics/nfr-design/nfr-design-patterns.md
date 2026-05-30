# NFR デザインパターン — gha-analytics

## Pattern 1: Retry Pattern（レート制限対応）

**適用NFR**: NFR-02（信頼性・レート制限自動リトライ）

**実装**: `@octokit/plugin-retry`

```typescript
import { Octokit } from '@octokit/rest'
import { retry } from '@octokit/plugin-retry'

const OctokitWithRetry = Octokit.plugin(retry)

const octokit = new OctokitWithRetry({
  auth: process.env.GITHUB_TOKEN,
  retry: {
    retries: 3,          // 最大リトライ回数
    retryAfter: 60,      // レート制限時のデフォルト待機秒数
  },
})
```

**動作**:
- 429 / 403（レート制限）: `x-ratelimit-reset` ヘッダーのリセット時刻まで自動待機してリトライ
- 5xx エラー: 指数バックオフでリトライ（最大3回）
- その他のエラー: リトライなし、即座にエラーとして返す

**トレードオフ**:
- ✅ 実装がシンプル（数行の設定のみ）
- ✅ Octokit公式サポート・テスト済み
- ⚠️ 待機中の残り時間をターミナルに表示する場合は別途ログフックが必要

---

## Pattern 2: Result Type Pattern（エラー伝播）

**適用NFR**: NFR-02（neverthrowによる型安全なエラーハンドリング）

**実装**: `neverthrow` の `ResultAsync<T, E>` で全インフラ操作をラップ

```typescript
// infra層: 各エラー型でResultAsyncを返す
fetchWorkflowRuns(repo: string): ResultAsync<WorkflowRun[], GitHubApiError>
upsertWorkflowRuns(runs: WorkflowRun[]): ResultAsync<void, DuckDbError>

// services層: andThen() でチェーンし AppError に統一
FetchService.run(): ResultAsync<FetchResult, AppError>

// cli層: match() でエラーをユーザーメッセージに変換
result.match(
  (data) => { console.log(formatSuccess(data)) },
  (err)  => { console.error(formatError(err)); process.exit(1) }
)
```

**エラーフロー**:
```
GitHubApiError / DuckDbError
  → Services層で AppError にマップ
  → CLI層で match() により終了コード1でユーザー向けメッセージを表示
```

---

## Pattern 3: Repository Pattern（データアクセス抽象化）

**適用NFR**: NFR-03（保守性・テスト容易性）

**実装**: `DuckDbStore` が全DuckDB操作を集約

- 呼び出し元（Services層）はSQLを知らない
- テスト時は `DuckDbStore` をモックまたはインメモリDBで置き換え可能
- スキーマ変更は `DuckDbStore` 内部のみを修正すればよい

---

## Pattern 4: Iterator Pattern（メモリ効率的なページネーション）

**適用NFR**: NFR-01（パフォーマンス・メモリ効率）

**実装**: `octokit.paginate.iterator()` で1ページずつ処理

```typescript
for await (const response of octokit.paginate.iterator(endpoint, params)) {
  const runs = response.data.workflow_runs
  await store.upsertWorkflowRuns(mapToWorkflowRuns(runs))

  // --since 打ち切り条件
  if (since && runs.every(r => new Date(r.created_at) < since)) break
}
```

- 全件をメモリにバッファリングせず、1ページ取得→保存→次ページの逐次処理
- `break` で途中打ち切りが可能

---

## Pattern 5: Template Pattern（HTML生成）

**適用NFR**: FR-04（HTMLレポート生成）

**実装**: `ReportFormatter.formatHtml()` がHTMLテンプレート文字列を生成

```typescript
function formatHtml(aggregations: DailyAggregation[], chartJsSource: string): string {
  const datasets = buildChartDatasets(aggregations)   // Chart.js形式のデータ
  const tableRows = buildTableRows(aggregations)       // HTMLテーブル行

  return `<!DOCTYPE html>
<html>
<head><script>${chartJsSource}</script></head>
<body>
  ...${tableRows}...
  <script>
    const data = ${JSON.stringify(datasets)};
    // Chart.js 初期化
  </script>
</body>
</html>`
}
```

- `chartJsSource` はビルド時に `node_modules/chart.js/dist/chart.umd.js` を `fs.readFileSync` で読み込んで渡す
- 生成HTMLは外部依存なしの単一ファイル
