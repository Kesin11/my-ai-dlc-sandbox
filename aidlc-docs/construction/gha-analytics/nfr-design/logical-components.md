# 論理コンポーネント設計 — gha-analytics

## コンポーネント構成

このプロジェクトはローカルCLIのPoC用途のため、外部インフラ（キュー・キャッシュ・ロードバランサー等）は不要です。
すべての処理はNode.jsプロセス内で完結します。

```
[ユーザー]
    │ pnpm exec gha-report <command>
    ▼
┌──────────────────────────────────────────────────┐
│                Node.js プロセス                   │
│                                                  │
│  CliApp (commander.js)                           │
│    ├── FetchService                              │
│    │     ├── GitHubApiClient                    │
│    │     │     └── @octokit/rest                │
│    │     │           └── @octokit/plugin-retry  │
│    │     └── DuckDbStore                        │
│    │           └── @duckdb/node-api             │
│    │                                            │
│    ├── ReportService                            │
│    │     ├── DuckDbStore                        │
│    │     ├── AggregationEngine（純粋関数）       │
│    │     └── ReportFormatter（純粋関数）         │
│    │           └── chart.js（インライン埋込）    │
│    │                                            │
│    └── UiService                               │
│          └── DuckDB CLIプロセス（spawn）        │
└──────────────────────────────────────────────────┘
    │                              │
    ▼                              ▼
[GitHub API]              [./gha-analytics.db]
（外部）                  （ローカルファイル）
```

---

## 論理コンポーネント一覧

| コンポーネント | 種別 | 役割 |
|---|---|---|
| CliApp | アプリ内 | commander.js エントリポイント・ルーティング |
| FetchService | アプリ内 | fetch フローのオーケストレーション |
| ReportService | アプリ内 | report フローのオーケストレーション |
| UiService | アプリ内 | DuckDB UIプロセス起動 |
| GitHubApiClient | アプリ内 | GitHub API通信・ページネーション・リトライ |
| DuckDbStore | アプリ内 | DuckDBファイルの管理・読み書き |
| AggregationEngine | アプリ内（純粋関数） | 集計計算（TypeScript側） |
| ReportFormatter | アプリ内（純粋関数） | HTML / JSON フォーマット |
| @octokit/plugin-retry | ライブラリ | レート制限・5xxエラーのリトライ |
| DuckDB CLIプロセス | 子プロセス（spawn） | DuckDB UIの起動のみ |
| GitHub API | 外部サービス | ワークフロー実行データの提供 |
| gha-analytics.db | ローカルファイル | DuckDBデータストア |

---

## 不採用のインフラコンポーネント（理由）

| コンポーネント | 不採用理由 |
|---|---|
| キュー（MQ / BullMQ等） | 非同期ジョブ処理が不要（CLIは同期実行） |
| キャッシュ（Redis等） | DuckDBファイルがキャッシュを兼ねる |
| サーキットブレーカー | 単一外部サービスへの単発リクエストのため不要 |
| ロードバランサー | 単一プロセス実行のため不要 |
| サービスディスカバリ | マイクロサービスではないため不要 |

---

## 追加パッケージ（NFR Designで確定）

tech-stack-decisions.md に追加:

```json
{
  "dependencies": {
    "@octokit/plugin-retry": "^x.y.z"
  }
}
```
