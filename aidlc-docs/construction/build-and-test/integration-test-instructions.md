# Integration Test Instructions

## Purpose
GitHub API → DuckDB → レポート生成の一連のエンドツーエンドフローを実際の環境で検証する。

## Prerequisites
- `GITHUB_TOKEN` 環境変数がセットされていること
- ビルド完了済み（`dist/` が存在すること）
- ネットワークアクセス可能（`api.github.com` への接続）

## Test Scenarios

### Scenario 1: データ取得 → DB保存
```bash
export GITHUB_TOKEN=<your_token>
node dist/cli/index.js fetch \
  --repo Kesin11/CIAnalyzer \
  --since 2026-04-01 \
  --db /tmp/gha-integration-test.db
```
- **Expected**: `Fetched X runs, saved X to /tmp/gha-integration-test.db`
- **Validated**: 796件以上のrunが取得できること（2026-04-01以降）

### Scenario 2: JSON レポート生成
```bash
node dist/cli/index.js report \
  --db /tmp/gha-integration-test.db \
  --from 2026-04-01 \
  --format json
```
- **Expected**: JSON配列が標準出力に出力される
- **Validated**: `CI` ワークフローが存在し、成功率・中央値が算出されること

### Scenario 3: 特定ワークフローのフィルタリング
```bash
node dist/cli/index.js report \
  --db /tmp/gha-integration-test.db \
  --from 2026-04-01 \
  --workflow CI \
  --format json
```
- **Expected**: `workflowName: "CI"` のレコードのみが返ること
- **Validated**: 43日分の日別集計レコードが存在すること

### Scenario 4: HTML レポート生成
```bash
node dist/cli/index.js report \
  --db /tmp/gha-integration-test.db \
  --from 2026-04-01 \
  --format html \
  --output /tmp/gha-report.html
```
- **Expected**: `Report written to /tmp/gha-report.html`
- **Validated**: HTMLファイルが生成され、Chart.js グラフが埋め込まれていること

### Scenario 5: エラーハンドリング（不正トークン）
```bash
GITHUB_TOKEN=invalid node dist/cli/index.js fetch \
  --repo Kesin11/CIAnalyzer \
  --since 2026-04-01
```
- **Expected**: `Auth error: ...` のエラーメッセージとexit 1

## 実行確認済み結果 (2026-05-30)

| シナリオ | 結果 |
|---|---|
| データ取得（796件） | ✅ PASS |
| JSON レポート生成（286レコード） | ✅ PASS |
| CIワークフロー フィルタ（43日分） | ✅ PASS |
| HTML レポート生成（190KB） | ✅ PASS |

## Notes
- サンドボックス環境では `api.github.com` へのアクセスがブロックされる場合がある
- DuckDB はファイルロックを保持するため、並行実行には異なる `--db` パスを使用すること
