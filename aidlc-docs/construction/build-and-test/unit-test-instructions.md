# Unit Test Execution

## Run Unit Tests

### 1. Execute All Unit Tests
```bash
pnpm test
```

### 2. Execute in Watch Mode (開発時)
```bash
pnpm test:watch
```

### 3. Review Test Results
- **Expected**: 71 tests pass, 0 failures (8 test files)
- **Test Coverage**: 主要ロジック網羅（ビジネスルール11件すべてカバー）
- **Test Framework**: Vitest v4.x

## Test Files

| ファイル | テスト数 | 対象 |
|---|---|---|
| `src/cli/index.test.ts` | CLI引数パース・コマンド分岐 | CLI層 |
| `src/domain/aggregation-engine.test.ts` | 日別集計・成功率・p95計算 | ドメイン層 |
| `src/domain/report-formatter.test.ts` | HTML/JSON出力フォーマット | ドメイン層 |
| `src/infra/duckdb-store.test.ts` | DB初期化・CRUD・クエリ | インフラ層 |
| `src/infra/github-api-client.test.ts` | API呼び出し・リトライ・エラー分類 | インフラ層 |
| `src/services/fetch-service.test.ts` | fetchコマンドのオーケストレーション | サービス層 |
| `src/services/report-service.test.ts` | reportコマンドのオーケストレーション | サービス層 |
| `src/services/ui-service.test.ts` | uiコマンドのオーケストレーション | サービス層 |

## Fix Failing Tests

If tests fail:
1. `pnpm test` の出力でどのテストが失敗しているか確認
2. 対象ソースファイルを修正
3. `pnpm test` を再実行して全通過を確認
