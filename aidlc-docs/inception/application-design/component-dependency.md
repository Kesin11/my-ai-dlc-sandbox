# コンポーネント依存関係

## 依存マトリクス

| コンポーネント | 依存先 |
|---|---|
| CliApp | FetchService, ReportService, UiService |
| FetchService | GitHubApiClient, DuckDbStore |
| ReportService | DuckDbStore, AggregationEngine, ReportFormatter |
| UiService | DuckDbStore |
| GitHubApiClient | @octokit/rest, neverthrow |
| DuckDbStore | @duckdb/node-api, neverthrow |
| AggregationEngine | （外部依存なし） |
| ReportFormatter | （外部依存なし） |

## 依存関係図

```
                    ┌─────────────────────────────────────────┐
                    │           src/cli/                       │
                    │              CliApp                       │
                    └──────────┬──────────┬───────────────────┘
                               │          │          │
              ┌────────────────┘    ┌─────┘    ┌────┘
              ▼                     ▼           ▼
   ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐
   │   src/services/  │  │   src/services/  │  │ src/services/│
   │   FetchService   │  │   ReportService  │  │  UiService   │
   └────┬─────────┬───┘  └──┬──────┬────┬──┘  └──────┬───────┘
        │         │          │      │    │             │
        ▼         │          ▼      │    │             ▼
┌─────────────┐  │  ┌────────────┐ │    │     ┌────────────┐
│ src/infra/  │  │  │ src/infra/ │ │    │     │ src/infra/ │
│GitHubApi    │  │  │ DuckDbStore│◀┘    │     │ DuckDbStore│
│Client       │  └─▶│            │      │     └────────────┘
└─────────────┘     └────────────┘      │
                                         │
              ┌──────────────────────────┘
              │
     ┌────────┴────────────────────┐
     │         src/domain/          │
     ├────────────────┬─────────────┤
     │ AggregationEngine│ReportFormatter│
     └────────────────┴─────────────┘
```

## データフロー

### fetchコマンド実行時
```
CLI引数
  → CliApp (argument parse)
  → FetchService.run()
  → GitHubApiClient.fetchWorkflowRuns()  [GitHub API]
  → DuckDbStore.upsertWorkflowRuns()     [DuckDB file]
  → 標準出力（取得・保存件数）
```

### reportコマンド実行時
```
CLI引数
  → CliApp (argument parse)
  → ReportService.run()
  → DuckDbStore.queryWorkflowRuns()      [DuckDB file]
  → AggregationEngine.aggregate()        [純粋関数]
  → ReportFormatter.formatText/Json()    [純粋関数]
  → 標準出力 or ファイル
```

### uiコマンド実行時
```
CLI引数
  → CliApp (argument parse)
  → UiService.launch()
  → DuckDB UI拡張起動                   [ブラウザ]
```

## レイヤー間通信ルール
- **CLI → Services**: `CommandOptions` 型でパラメータを渡す
- **Services → Infra**: `ResultAsync<T, E>` で結果を受け取る（neverthrow）
- **Services → Domain**: 同期的な純粋関数呼び出し（Result型不要）
- **エラー伝播**: 各レイヤーの固有エラー型は Services 層で `AppError` に統一してCLIに返す
