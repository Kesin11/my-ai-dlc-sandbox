# ビジネスロジックモデル — gha-analytics

## 1. データ取得フロー（FetchService）

```
入力: FetchCommandOptions
  │
  ├─ GITHUB_TOKEN 環境変数を読み込む
  ├─ DuckDbStore.initialize(dbPath) で DB 接続・スキーマ初期化
  │
  ├─ GitHubApiClient.fetchWorkflowRuns(repo, { workflow?, since? })
  │     │
  │     ├─ @octokit/rest 標準の octokit.paginate.iterator() を使用
  │     │   （追加パッケージ不要。1ページずつ処理・途中 break 可能）
  │     │
  │     ├─ エンドポイント:
  │     │   workflow 未指定: GET /repos/{owner}/{repo}/actions/runs
  │     │   workflow 指定時: GET /repos/{owner}/{repo}/actions/workflows/{workflow}/runs
  │     │   クエリパラメータ: per_page=100, status=completed
  │     │
  │     ├─ ページネーション打ち切り条件（since 指定時）:
  │     │   ページ内の全 run の created_at が since より古い場合に break
  │     │
  │     └─ WorkflowRun[] を返す
  │
  ├─ DuckDbStore.upsertWorkflowRuns(runs)
  │     └─ INSERT OR REPLACE INTO workflow_runs VALUES (...)
  │
  └─ FetchResult（fetchedCount, savedCount）を返す
```

### GitHub API レスポンスから WorkflowRun への変換

```
run.id           → id
"{owner}/{repo}" → repo
run.name         → workflowName
run.conclusion   → status（マッピングテーブル参照）
(run.updated_at - run.created_at) in ms → durationMs
new Date(run.created_at)  → createdAt
```

**未完了 run の除外条件**: `run.status !== 'completed'` または `run.conclusion === null` の場合はスキップ

---

## 2. 集計フロー（ReportService）

```
入力: ReportCommandOptions
  │
  ├─ DuckDbStore.initialize(dbPath)
  ├─ from/to 省略時のデフォルト計算:
  │     to   = 今日の日付（ローカルTZ、23:59:59）
  │     from = 3日前の日付（ローカルTZ、00:00:00）
  │
  ├─ DuckDbStore.queryWorkflowRuns({ repo?, workflow?, from, to })
  │     └─ 集計SQLを実行（下記参照）
  │
  └─ DailyAggregation[] → ReportFormatter.formatHtml/Json()
```

### 集計SQL（DuckDB）

```sql
-- セッション初期化時に実行（DuckDbStore.initialize() 内）
SET TimeZone = :timezone;  -- process.env.TZ || 'UTC'

-- 集計クエリ
SELECT
  strftime(created_at, '%Y-%m-%d')                                        AS date,
  workflow_name,
  PERCENTILE_CONT(0.5)  WITHIN GROUP (ORDER BY duration_ms)               AS median_duration_ms,
  PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms)               AS p95_duration_ms,
  MAX(duration_ms)                                                          AS max_duration_ms,
  COUNT(*) FILTER (WHERE status = 'success')::DOUBLE / COUNT(*)            AS success_rate,
  COUNT(*)                                                                  AS total_runs,
  COUNT(*) FILTER (WHERE status = 'success')                               AS success_count,
  COUNT(*) FILTER (WHERE status = 'failure')                               AS failure_count,
  COUNT(*) FILTER (WHERE status = 'cancelled')                             AS cancelled_count
FROM workflow_runs
WHERE repo = :repo
  AND created_at >= :from
  AND created_at <= :to
  [AND workflow_name = :workflow]  -- workflow 指定時のみ
GROUP BY date, workflow_name
ORDER BY date ASC, workflow_name ASC
```

**タイムゾーン適用方法**: DuckDbStore 初期化時に `SET TimeZone = <TZ>` を実行することで、`strftime` が自動的にローカルTZで日付を返す

---

## 3. HTMLレポート生成（ReportFormatter.formatHtml）

```
入力: DailyAggregation[], chartJsSource: string
  │
  ├─ ワークフロー名ごとにデータをグループ化
  ├─ 日付配列（x軸ラベル）を構築
  ├─ 各メトリクスのデータ配列を構築:
  │     - 実行時間: median / p95 / max（ミリ秒 → 秒変換）
  │     - 成功率: success_rate × 100（%）
  │
  ├─ Chart.js データオブジェクトを JSON 文字列として組み込む
  ├─ chartJsSource を <script> タグにインライン埋め込み
  │
  └─ 自己完結 HTML 文字列を返す
```

### HTMLレポートの構成

```
<html>
  <head>
    <script>/* Chart.js source inlined */</script>
  </head>
  <body>
    <h1>GitHub Actions Report: {repo}</h1>
    <p>Period: {from} - {to}</p>

    <!-- ワークフローごとにセクション -->
    <section>
      <h2>Workflow: {workflowName}</h2>
      <canvas id="duration-chart-{n}"></canvas>  <!-- 折れ線: median/p95/max -->
      <canvas id="success-chart-{n}"></canvas>   <!-- 棒グラフ: 成功率 -->
      <table>...</table>                          <!-- 数値テーブル -->
    </section>
  </body>
</html>
```

---

## 4. DuckDB UI 起動フロー（UiService）

```
入力: UiCommandOptions
  │
  ├─ DBファイルの存在確認（fs.existsSync）
  │     └─ 存在しない場合: AppError.notFound
  │
  ├─ DuckDB CLI プロセスを spawn:
  │     duckdb {dbPath} -c "INSTALL ui; LOAD ui; CALL start_ui();"
  │
  └─ プロセス起動確認 → ブラウザが自動オープン
```

---

## 5. Agent Skills（Claude Code）

`.claude/skills/gha-analytics.md` として配置するスキル定義:

- スキルのトリガー条件（例: 「CIのデータを分析して」「ワークフローのボトルネックを調べて」）
- スキルが実行できる操作:
  - `gha-report fetch --repo <repo>` でデータ取得
  - `gha-report report --format json` でデータ出力
  - DuckDB SQL クエリによるアドホック分析
- 出力されたJSONデータをAIが解釈してボトルネック・改善案を提案する手順

---

## テスト観点メモ（Vitest 通常テスト）

PBTは採用しないが、以下の不変条件はVitestの通常テストでカバーする：

| コンポーネント | テスト内容 |
|---|---|
| AggregationEngine | `successCount + failureCount + cancelledCount === totalRuns` |
| AggregationEngine | `0.0 ≤ successRate ≤ 1.0` |
| AggregationEngine | `medianDurationMs ≤ p95DurationMs ≤ maxDurationMs` |
| ReportFormatter | `JSON.parse(formatJson(data))` の集計値が入力と一致する |
