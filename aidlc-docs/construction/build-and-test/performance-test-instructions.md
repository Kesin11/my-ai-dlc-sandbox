# Performance Test Instructions

## Purpose
本ツールはローカルCLIのPoCであり、本格的な負荷テストは対象外。
ただし、以下の性能特性を実測して記録する。

## Performance Requirements (PoC基準)

| 項目 | 目標 | 実測値 (2026-05-30) |
|---|---|---|
| fetch: 1000件以下 | < 30秒 | ~10秒（796件） |
| report: JSON生成 | < 5秒 | < 1秒 |
| report: HTML生成 | < 10秒 | < 1秒 |
| ユニットテスト全件 | < 10秒 | 0.7秒（71テスト） |

## Performance Measurement

### 1. fetchコマンドの所要時間計測
```bash
time node dist/cli/index.js fetch \
  --repo Kesin11/CIAnalyzer \
  --since 2026-04-01 \
  --db /tmp/gha-perf-test.db
```

### 2. reportコマンドの所要時間計測
```bash
time node dist/cli/index.js report \
  --db /tmp/gha-perf-test.db \
  --from 2026-04-01 \
  --format json > /dev/null
```

### 3. ユニットテストの所要時間確認
```bash
pnpm test
# Duration行を確認: "Duration Xms"
```

## Bottleneck Analysis

| 処理 | ボトルネック | 対策 |
|---|---|---|
| fetch | GitHub API のページネーション（100件/page） | `--since` で範囲を絞ること |
| DuckDB 初期化 | 初回接続オーバーヘッド | 許容範囲内（<1秒） |
| HTML生成 | Chart.js の埋め込みサイズ（~188KB） | 本番化時はCDN参照を検討 |

## Notes
- GitHub API レート制限: 5000 req/hour（認証あり）
- DuckDB はインメモリ処理のため、クエリ速度は非常に高速
- パフォーマンステストツール（k6等）は本PoC段階では不要
