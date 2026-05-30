# services/ レイヤー — コードサマリー

## 実装ファイル

| ファイル | 説明 |
|---|---|
| `src/services/fetch-service.ts` | `FetchService.run()` — BR-01/02バリデーション、GitHubApiClient + DuckDbStore オーケストレーション |
| `src/services/report-service.ts` | `ReportService.run()` — BR-07デフォルト期間、DuckDbStore + ReportFormatter オーケストレーション |
| `src/services/ui-service.ts` | `UiService.launch()` — BR-10 DBファイル確認、duckdb CLI spawn |

## テスト

| ファイル | テスト数 | カバー観点 |
|---|---|---|
| `src/services/fetch-service.test.ts` | 8 | BR-01/02、storage/fetch エラー伝播、mockによる依存注入 |
| `src/services/report-service.test.ts` | 8 | BR-07デフォルト期間、format分岐、エラー伝播 |
| `src/services/ui-service.test.ts` | 2 | BR-10 DBファイル不在エラー |

## 実装メモ

- mock作成には `okAsync()`/`errAsync()` を使用（`fromSafePromise(ok(...))` は二重ラップになるため不可）
- `QueryOptions.repo` はオプショナル（`report` コマンドは全repoのデータを対象にする設計）
- `ReportService` で `loadChartJs()` が失敗してもフォールバックで空scriptを返す
