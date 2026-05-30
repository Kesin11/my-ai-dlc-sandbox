# domain/ レイヤー — コードサマリー

## 実装ファイル

| ファイル | 説明 |
|---|---|
| `src/domain/aggregation-engine.ts` | `aggregate(WorkflowRun[]) -> DailyAggregation[]` 純粋関数。日別×ワークフロー別集計。TypeScript側でパーセンタイル計算。 |
| `src/domain/report-formatter.ts` | `formatJson()` / `formatHtml()`。Chart.jsインライン埋め込みの自己完結HTML生成。 |

## テスト

| ファイル | テスト数 | カバー観点 |
|---|---|---|
| `src/domain/aggregation-engine.test.ts` | 10 | 不変条件3件（totalRuns整合性、successRate範囲、percentile順序）、BR-09、ソート順 |
| `src/domain/report-formatter.test.ts` | 12 | JSON整合性、空データ表示、BR-09警告、Chart.jsインライン |

## 実装メモ

- `percentile()` 関数: ソート済み配列の線形補間で PERCENTILE_CONT 相当を実装
- タイムゾーン: `toLocalDateString()` が `new Date()` のローカルTZを使用（`process.env.TZ` に依存）
- `lowDataWarning`: `totalRuns < 5` のとき `true`（BR-09）
