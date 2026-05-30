# infra/ レイヤー — コードサマリー

## 実装ファイル

| ファイル | 説明 |
|---|---|
| `src/infra/duckdb-store.ts` | `DuckDbStore` クラス。`@duckdb/node-api` を使ったDuckDB操作。initialize/upsert/query/close を `ResultAsync` でラップ。 |
| `src/infra/github-api-client.ts` | `GitHubApiClient` クラス。`@octokit/rest` + `@octokit/plugin-retry` によるGitHub Actions API取得。`ResultAsync` でラップ。 |

## テスト

| ファイル | テスト数 | カバー観点 |
|---|---|---|
| `src/infra/duckdb-store.test.ts` | 13 | インメモリDB、upsert（BR-05）、日付フィルター、ワークフローフィルター、不変条件3件 |
| `src/infra/github-api-client.test.ts` | 10 | BR-03/04/06、conclusionマッピング、エラー分類 |

## 実装メモ

- DuckDB: `@duckdb/node-api` v1.5.3。BIGINT型は `BigInt` で返るため `Number()` 変換が必要
- パラメータ: すべて `bindVarchar` + SQL側の `::BIGINT`/`::TIMESTAMPTZ` キャストで型変換
- Octokit: `retryAfterBaseValue: 60000`（ミリ秒）。`retryAfter` は型定義に存在しない
- ページネーション: `octokit.paginate.iterator()` を使い最大10,000件でbreak
