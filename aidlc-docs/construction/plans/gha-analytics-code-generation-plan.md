# gha-analytics コード生成プラン

## ユニット情報
- **ユニット名**: gha-analytics
- **プロジェクト種別**: Greenfield / 単一ユニット
- **アプリコード配置**: `/home/kesin/github/kesin11/my-ai-dlc-sandbox/` （aidlc-docs/ 以外）
- **ドキュメント配置**: `aidlc-docs/construction/gha-analytics/code/`

## 実装するストーリー
- EP1: GitHub Actions データ収集（fetch コマンド）
- EP2: データ分析・集計レポート（report コマンド）
- EP3: DuckDB UI 起動（ui コマンド）
- EP4: Claude Code スキル統合（Agent Skills）

## 技術スタック
- TypeScript / Node.js >=26
- pnpm 11系
- commander.js, @octokit/rest, @octokit/plugin-retry, @duckdb/node-api
- neverthrow, chart.js, vitest

---

# Part 1: プロジェクト構造セットアップ

## Step 1: package.json / tsconfig.json / pnpm セットアップ
- [ ] `package.json` 作成（name: gha-analytics, type: module, bin: gha-report）
- [ ] `tsconfig.json` 作成（ESNext, NodeNext, strict）
- [ ] `.npmrc` 作成（pnpm設定）
- [ ] pnpm install で依存関係を解決・バージョン確定
- [ ] `src/` ディレクトリ構造作成

## Step 2: 型定義ファイル生成
- [ ] `src/types.ts` — 全ドメイン型定義（WorkflowRun, DailyAggregation, AppError 等）

---

# Part 2: domain/ レイヤー生成

## Step 3: AggregationEngine 実装
- [ ] `src/domain/aggregation-engine.ts` — aggregate() 純粋関数
  - 日別グループ化、中央値・p95・max 算出（DuckDB SQL集計を呼び出す形ではなく、TypeScript側集計）
  - BR-09: 5件未満の警告フラグ付き
  - テスト観点: `successCount + failureCount + cancelledCount === totalRuns`
  - テスト観点: `0.0 ≤ successRate ≤ 1.0`
  - テスト観点: `medianDurationMs ≤ p95DurationMs ≤ maxDurationMs`

## Step 4: AggregationEngine ユニットテスト
- [ ] `src/domain/aggregation-engine.test.ts` — Vitest テスト

## Step 5: ReportFormatter 実装
- [ ] `src/domain/report-formatter.ts` — formatHtml(), formatJson()
  - Chart.js インライン埋め込み（fs.readFileSync）
  - BR-09 警告表示（5件未満の注記）
  - 空データの "No data found for this period." 表示

## Step 6: ReportFormatter ユニットテスト
- [ ] `src/domain/report-formatter.test.ts` — Vitest テスト

## Step 7: domain レイヤー ドキュメントサマリー
- [ ] `aidlc-docs/construction/gha-analytics/code/domain-summary.md`

---

# Part 3: infra/ レイヤー生成

## Step 8: DuckDbStore 実装
- [ ] `src/infra/duckdb-store.ts` — initialize(), upsertWorkflowRuns(), queryWorkflowRuns(), close()
  - スキーマ初期化（CREATE TABLE IF NOT EXISTS）
  - BR-05: INSERT OR REPLACE（upsert）
  - BR-08: SET TimeZone による TZ 設定
  - 集計SQL（PERCENTILE_CONT, strftime）
  - neverthrow ResultAsync でラップ

## Step 9: DuckDbStore ユニットテスト
- [ ] `src/infra/duckdb-store.test.ts` — インメモリ DuckDB を使用

## Step 10: GitHubApiClient 実装
- [ ] `src/infra/github-api-client.ts` — fetchWorkflowRuns()
  - @octokit/plugin-retry によるリトライ設定（NFR Pattern 1）
  - paginate.iterator() によるページネーション（NFR Pattern 4）
  - BR-03: 未完了 Run の除外
  - BR-04: duration_ms 算出
  - BR-06: ページネーション打ち切り条件（--since）・最大10,000件ガード
  - conclusion → status マッピング
  - neverthrow ResultAsync でラップ

## Step 11: GitHubApiClient ユニットテスト
- [ ] `src/infra/github-api-client.test.ts` — Vitest（octokit モック）

## Step 12: infra レイヤー ドキュメントサマリー
- [ ] `aidlc-docs/construction/gha-analytics/code/infra-summary.md`

---

# Part 4: services/ レイヤー生成

## Step 13: FetchService 実装
- [ ] `src/services/fetch-service.ts` — run(options: FetchCommandOptions)
  - BR-01: GITHUB_TOKEN バリデーション
  - BR-02: repo フォーマットバリデーション
  - GitHubApiClient + DuckDbStore のオーケストレーション
  - neverthrow andThen() でエラーを AppError に統一

## Step 14: FetchService ユニットテスト
- [ ] `src/services/fetch-service.test.ts`

## Step 15: ReportService 実装
- [ ] `src/services/report-service.ts` — run(options: ReportCommandOptions)
  - BR-07: デフォルトレポート期間（3日前〜今日）
  - DuckDbStore + AggregationEngine + ReportFormatter のオーケストレーション
  - format: 'html' | 'json' の分岐

## Step 16: ReportService ユニットテスト
- [ ] `src/services/report-service.test.ts`

## Step 17: UiService 実装
- [ ] `src/services/ui-service.ts` — launch(options: UiCommandOptions)
  - BR-10: DBファイル存在確認
  - duckdb CLI spawn（INSTALL ui; LOAD ui; CALL start_ui();）

## Step 18: UiService ユニットテスト
- [ ] `src/services/ui-service.test.ts`

## Step 19: services レイヤー ドキュメントサマリー
- [ ] `aidlc-docs/construction/gha-analytics/code/services-summary.md`

---

# Part 5: cli/ レイヤー生成

## Step 20: CLI エントリポイント実装
- [ ] `src/cli/index.ts` — CliApp.buildProgram(), main()
  - commander.js サブコマンド: fetch, report, ui
  - `fetch`: --repo（必須）, --workflow, --since, --db
  - `report`: --db, --workflow, --from, --to, --format（html|json）, --output
  - `ui`: --db
  - neverthrow result.match() でエラーハンドリング・process.exit(1)

## Step 21: CLI ユニットテスト
- [ ] `src/cli/index.test.ts` — コマンドパース・ルーティングのテスト

## Step 22: cli レイヤー ドキュメントサマリー
- [ ] `aidlc-docs/construction/gha-analytics/code/cli-summary.md`

---

# Part 6: Agent Skills & ドキュメント

## Step 23: Claude Code Agent Skills 実装
- [ ] `.claude/skills/gha-analytics.md` — BR-11: スキル定義
  - YAML frontmatter（trigger条件）
  - gha-report fetch / report / DuckDB SQL 操作手順

## Step 24: README 作成
- [ ] `README.md` — インストール・使用方法・コマンドリファレンス

## Step 25: build-and-test ドキュメント（次フェーズの準備）
- [ ] `aidlc-docs/construction/gha-analytics/code/code-generation-summary.md`

---

## 完了基準
- 全ステップのチェックボックスが [x]
- `pnpm install` が成功する
- `pnpm exec tsc --noEmit` がエラーなし
- `pnpm test` が全テスト通過
