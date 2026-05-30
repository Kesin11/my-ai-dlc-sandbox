# gha-analytics

GitHub Actions のワークフロー実行データを収集・分析する CLI ツールです。DuckDB にデータを保存し、HTML/JSON レポートを生成します。

## インストール

```bash
pnpm install
pnpm build
```

または直接実行:

```bash
pnpm dev -- fetch --repo owner/repo
```

## 必要な環境変数

```bash
export GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxx
```

## コマンドリファレンス

### `gha-report fetch`

GitHub Actions のワークフロー実行データを取得して DuckDB に保存します。

```bash
gha-report fetch --repo <owner/repo> [options]
```

| オプション | 必須 | 説明 |
|---|---|---|
| `--repo <owner/repo>` | ✅ | リポジトリ名（例: `octocat/hello-world`） |
| `--workflow <name>` | - | ワークフロー名でフィルター |
| `--since <date>` | - | 指定日以降のデータのみ取得（ISO 8601） |
| `--db <path>` | - | DB ファイルパス（デフォルト: `./gha-analytics.db`） |

**例:**

```bash
gha-report fetch --repo my-org/my-repo
gha-report fetch --repo my-org/my-repo --workflow "CI" --since 2024-01-01
```

### `gha-report report`

保存済みデータから集計レポートを生成します。

```bash
gha-report report [options]
```

| オプション | 説明 |
|---|---|
| `--db <path>` | DB ファイルパス（デフォルト: `./gha-analytics.db`） |
| `--workflow <name>` | ワークフロー名でフィルター |
| `--from <YYYY-MM-DD>` | 集計開始日（デフォルト: 3日前） |
| `--to <YYYY-MM-DD>` | 集計終了日（デフォルト: 今日） |
| `--format <html\|json>` | 出力形式（デフォルト: `html`） |
| `--output <path>` | 出力ファイルパス（省略時: stdout） |

**例:**

```bash
# HTML レポートをファイルに保存
gha-report report --format html --output report.html

# JSON レポートを stdout に出力
gha-report report --format json --from 2024-01-01 --to 2024-01-31

# 特定ワークフローのレポート
gha-report report --workflow "CI" --format json
```

### `gha-report ui`

DuckDB の Web UI をブラウザで起動します（`duckdb` CLI が必要）。

```bash
gha-report ui [--db <path>]
```

起動後、http://localhost:4213 がブラウザで自動的に開きます。

> **Note**: DuckDB CLI が必要です → https://duckdb.org/docs/installation/

#### Web UI でのクエリ例

```sql
-- 全データ確認
SELECT * FROM workflow_runs LIMIT 20;

-- ワークフロー一覧と件数
SELECT workflow_name, COUNT(*) AS runs
FROM workflow_runs
GROUP BY workflow_name
ORDER BY runs DESC;

-- ワークフロー別の成功率（全期間）
SELECT
  workflow_name,
  COUNT(*) AS total,
  ROUND(100.0 * SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) / COUNT(*), 1) AS success_rate_pct
FROM workflow_runs
GROUP BY workflow_name
ORDER BY total DESC;

-- 月別成功率（特定ワークフロー）
SELECT
  strftime(created_at, '%Y-%m') AS month,
  COUNT(*) AS total,
  ROUND(100.0 * SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) / COUNT(*), 1) AS success_rate_pct
FROM workflow_runs
WHERE workflow_name = 'CI'
GROUP BY month
ORDER BY month;

-- 実行時間が長いワークフロー上位10件
SELECT
  workflow_name,
  ROUND(AVG(duration_ms) / 1000.0, 1) AS avg_sec,
  ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) / 1000.0, 1) AS p95_sec,
  COUNT(*) AS total_runs
FROM workflow_runs
GROUP BY workflow_name
ORDER BY avg_sec DESC
LIMIT 10;

-- 直近30日の日別失敗数
SELECT
  DATE_TRUNC('day', created_at) AS day,
  SUM(CASE WHEN status = 'failure' THEN 1 ELSE 0 END) AS failures
FROM workflow_runs
WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY day
ORDER BY day;
```

## DB Schema

```sql
CREATE TABLE workflow_runs (
  id            BIGINT    PRIMARY KEY,
  repo          VARCHAR   NOT NULL,
  workflow_name VARCHAR   NOT NULL,
  status        VARCHAR   NOT NULL,  -- 'success' | 'failure' | 'cancelled'
  duration_ms   BIGINT    NOT NULL,
  created_at    TIMESTAMP NOT NULL
);
```

## 開発

```bash
# テスト実行
pnpm test

# 型チェック
pnpm typecheck

# ビルド
pnpm build
```

## レポートの見方

HTML レポートには各ワークフローごとに以下が含まれます:

- **Duration チャート**: 日別の中央値・p95・最大実行時間（折れ線グラフ）
- **Success Rate チャート**: 日別の成功率（棒グラフ）
- **データテーブル**: 数値一覧

> **Note**: 1日あたりの実行件数が5件未満の場合、`(Note: fewer than 5 runs)` と表示されます（統計的有意性の警告）。
