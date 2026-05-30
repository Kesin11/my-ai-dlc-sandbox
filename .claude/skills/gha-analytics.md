---
name: gha-analytics
description: Analyze GitHub Actions workflow performance using gha-report CLI and DuckDB
triggers:
  - "CIのデータを分析して"
  - "ワークフローのボトルネックを調べて"
  - "GitHub Actionsの実行時間を教えて"
  - "workflow performance"
  - "CI analytics"
  - "actions report"
---

# gha-analytics Skill

GitHub Actions のワークフロー実行データを収集・分析するスキルです。

## 必要な環境変数

- `GITHUB_TOKEN`: GitHub Personal Access Token（`repo` スコープ必須）

## 基本操作

### データ収集

```bash
# リポジトリのワークフロー実行データを取得
gha-report fetch --repo owner/repo

# 特定ワークフローのみ取得
gha-report fetch --repo owner/repo --workflow "CI"

# 指定日以降のデータのみ取得
gha-report fetch --repo owner/repo --since 2024-01-01

# DBファイルのパスを指定
gha-report fetch --repo owner/repo --db ./my-analytics.db
```

### レポート生成

```bash
# JSONレポート出力（AI解析に最適）
gha-report report --format json

# HTMLレポート生成（Chart.js グラフ付き）
gha-report report --format html --output report.html

# 期間を指定してJSONレポート
gha-report report --format json --from 2024-01-01 --to 2024-01-31

# 特定ワークフローのレポート
gha-report report --format json --workflow "CI"
```

### DuckDB UI 起動

```bash
gha-report ui
```

## AI によるアドホック分析手順

1. `gha-report fetch --repo <repo>` でデータを収集
2. `gha-report report --format json` で集計データを取得
3. JSON データをもとに以下の観点で分析:
   - **ボトルネック特定**: `p95DurationMs` が高いワークフロー・日付
   - **信頼性評価**: `successRate` が低いワークフロー
   - **傾向分析**: 日別の `medianDurationMs` の推移
   - **改善提案**: 実行時間・失敗率に基づく最適化案

## DuckDB SQL によるアドホック分析

```sql
-- 最も遅いワークフロー TOP 5
SELECT workflow_name, AVG(duration_ms) AS avg_ms
FROM workflow_runs
GROUP BY workflow_name
ORDER BY avg_ms DESC
LIMIT 5;

-- 直近7日の失敗率
SELECT
  strftime(created_at, '%Y-%m-%d') AS date,
  COUNT(*) FILTER (WHERE status = 'failure') * 100.0 / COUNT(*) AS failure_rate
FROM workflow_runs
WHERE created_at >= NOW() - INTERVAL '7 days'
GROUP BY date
ORDER BY date;
```
