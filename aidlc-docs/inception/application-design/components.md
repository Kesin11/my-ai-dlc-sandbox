# コンポーネント定義

## レイヤー構成

```
src/
  cli/       ← CLIエントリポイント・コマンド定義
  services/  ← サービス層（オーケストレーション）
  infra/     ← 外部システムアダプター（GitHub API、DuckDB）
  domain/    ← ドメインロジック（集計、フォーマット）
```

---

## cli/ レイヤー

### CliApp
- **責務**: commander.jsのセットアップ、サブコマンド登録、引数パース
- **依存**: FetchService, ReportService, UiService
- **エントリポイント**: `src/cli/index.ts`

---

## services/ レイヤー

### FetchService
- **責務**: GitHub Actionsデータの取得とDuckDBへの保存を統括する
- **依存**: GitHubApiClient, DuckDbStore
- **エラー型**: `ResultAsync<void, AppError>`（neverthrow）

### ReportService
- **責務**: DuckDBからのデータ取得・集計・フォーマット出力を統括する
- **依存**: DuckDbStore, AggregationEngine, ReportFormatter
- **エラー型**: `ResultAsync<ReportOutput, AppError>`（neverthrow）

### UiService
- **責務**: DuckDB UIのローカルプロセスを起動する
- **依存**: DuckDbStore（DBファイルパス解決）
- **エラー型**: `ResultAsync<void, AppError>`（neverthrow）

---

## infra/ レイヤー

### GitHubApiClient
- **責務**: @octokit/rest を使い GitHub REST API からワークフロー実行データを取得する
- **扱う関心事**: ページネーション、APIレート制限ハンドリング、認証（GITHUB_TOKEN）
- **エラー型**: `ResultAsync<WorkflowRun[], GitHubApiError>`（neverthrow）

### DuckDbStore
- **責務**: @duckdb/node-api を使いDuckDBファイルの作成・スキーマ管理・データ読み書きを行う
- **扱う関心事**: スキーマ初期化、upsert（重複防止）、日付範囲・ワークフロー名でのクエリ
- **エラー型**: `ResultAsync<T, DuckDbError>`（neverthrow）

---

## domain/ レイヤー

### AggregationEngine
- **責務**: ワークフロー実行データを日ごとに集計する（中央値・p95・最大値・成功率）
- **特性**: 純粋関数（I/Oなし）、外部依存なし
- **エラー型**: 同期的な純粋関数のためResult型不要

### ReportFormatter
- **責務**: 集計結果をテキストまたはJSON文字列にフォーマットする
- **特性**: 純粋関数（I/Oなし）、外部依存なし
- **エラー型**: 同期的な純粋関数のためResult型不要
