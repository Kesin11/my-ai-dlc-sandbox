# Application Design（統合ドキュメント）

## 技術スタック決定

| 項目 | 選択 |
|------|------|
| CLIフレームワーク | commander.js |
| GitHub APIクライアント | @octokit/rest |
| DuckDB Node.jsバインディング | @duckdb/node-api |
| エラーハンドリング | neverthrow（Result型） |
| コード構成 | レイヤー別（cli / services / infra / domain） |
| レポート出力（デフォルト） | HTML（Chart.jsインライン埋め込み、単一ファイル） |
| レポート出力（AI分析用） | JSON |

---

## ディレクトリ構成

```
src/
  cli/
    index.ts              ← エントリポイント、commander.js セットアップ
    commands/
      fetch.ts            ← fetchサブコマンドハンドラー
      report.ts           ← reportサブコマンドハンドラー
      ui.ts               ← uiサブコマンドハンドラー
  services/
    fetch-service.ts
    report-service.ts
    ui-service.ts
  infra/
    github-api-client.ts
    duckdb-store.ts
  domain/
    aggregation-engine.ts
    report-formatter.ts
  types/
    index.ts              ← WorkflowRun, DailyAggregation, AppError 等の共通型
```

---

## コンポーネントサマリー

### cli/ レイヤー
| コンポーネント | 責務 |
|---|---|
| CliApp | commander.js セットアップ、サブコマンド登録、エントリポイント |

### services/ レイヤー
| コンポーネント | 責務 |
|---|---|
| FetchService | GitHub API取得 → DuckDB保存 のオーケストレーション |
| ReportService | DuckDB取得 → 集計 → フォーマット のオーケストレーション |
| UiService | DuckDB UI 起動 |

### infra/ レイヤー
| コンポーネント | 責務 |
|---|---|
| GitHubApiClient | @octokit/rest ラッパー。ページネーション・レート制限対応 |
| DuckDbStore | @duckdb/node-api ラッパー。スキーマ管理・upsert・クエリ |

### domain/ レイヤー
| コンポーネント | 責務 |
|---|---|
| AggregationEngine | 日ごと集計（中央値・p95・最大・成功率）。純粋関数 |
| ReportFormatter | テキスト / JSON フォーマット。純粋関数 |

---

## エラー型設計（neverthrow）

```typescript
// 各レイヤーの固有エラー
type GitHubApiError = { type: 'auth' | 'rateLimit' | 'notFound' | 'network'; message: string }
type DuckDbError    = { type: 'init' | 'query' | 'write' | 'notFound'; message: string }

// Services 層で統一するアプリエラー
type AppError =
  | { kind: 'fetch';     cause: GitHubApiError }
  | { kind: 'storage';   cause: DuckDbError }
  | { kind: 'notFound';  message: string }
  | { kind: 'unavailable'; message: string }
```

---

## 詳細リファレンス

- コンポーネント詳細: [components.md](components.md)
- メソッド定義: [component-methods.md](component-methods.md)
- サービス設計: [services.md](services.md)
- 依存関係・データフロー: [component-dependency.md](component-dependency.md)
