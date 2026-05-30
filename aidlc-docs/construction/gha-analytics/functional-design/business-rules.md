# ビジネスルール — gha-analytics

## BR-01: 環境変数バリデーション

| ルール | 内容 |
|---|---|
| GITHUB_TOKEN 必須 | `fetch` コマンド実行時に `GITHUB_TOKEN` 環境変数が未設定の場合、即座にエラーメッセージを表示して終了コード1で終了する |
| エラーメッセージ | `"Error: GITHUB_TOKEN environment variable is not set."` |

---

## BR-02: リポジトリ名バリデーション

| ルール | 内容 |
|---|---|
| フォーマット | `owner/repo` 形式（スラッシュ1つ、前後に文字列）に一致しない場合はエラー |
| 正規表現 | `/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/` |
| エラーメッセージ | `"Error: Repository must be in 'owner/repo' format."` |

---

## BR-03: 未完了 Run の除外

| ルール | 内容 |
|---|---|
| 条件 | `run.status !== 'completed'` または `run.conclusion === null` の Run はスキップする |
| 理由 | 実行中・キュー待ちの Run は `duration_ms` が算出できない |

---

## BR-04: `duration_ms` の算出

| ルール | 内容 |
|---|---|
| 計算式 | `new Date(run.updated_at).getTime() - new Date(run.created_at).getTime()` |
| 下限 | 結果が 0 以下の場合は `0` に丸める（APIの時刻誤差対策） |
| 単位 | ミリ秒（整数） |

---

## BR-05: 重複データの上書き（INSERT OR REPLACE）

| ルール | 内容 |
|---|---|
| 動作 | 同一 `id`（Run ID）のレコードが既に存在する場合、全フィールドを新しい値で上書きする |
| 理由 | GitHub API は Run の最終状態を返すため、再取得で正確な値に更新される |

---

## BR-06: ページネーション打ち切り条件

| ルール | 内容 |
|---|---|
| `--since` 指定時 | ページ内の Run の `created_at` が全て `--since` より古い場合、以降のページ取得を停止する |
| `--since` 未指定 | 全ページを取得する（GitHub APIの上限まで） |
| 最大件数ガード | 1リポジトリあたり最大10,000件取得（APIコスト対策。オプションで上書き可） |

---

## BR-07: デフォルトレポート期間

| ルール | 内容 |
|---|---|
| デフォルト `--from` | コマンド実行日の3日前（00:00:00 ローカルTZ） |
| デフォルト `--to` | コマンド実行日（23:59:59 ローカルTZ） |
| 明示指定 | `--from`/`--to` が指定された場合はその日付を使用（ISO 8601 形式: `YYYY-MM-DD`） |

---

## BR-08: タイムゾーン処理

| ルール | 内容 |
|---|---|
| 保存形式 | `created_at` は UTC `TIMESTAMPTZ` で保存（GitHub APIの値をそのまま） |
| 集計時変換 | DuckDB セッション初期化時に `SET TimeZone = <TZ>` を実行（`process.env.TZ \|\| 'UTC'`） |
| 日付グループ | `strftime(created_at, '%Y-%m-%d')` がローカルTZ基準の日付文字列を返す |

---

## BR-09: p95 が意味を持つ最低件数

| ルール | 内容 |
|---|---|
| 強制はしない | 件数が少なくても（1件でも）計算を行い結果を返す |
| 警告表示 | 1日あたりの件数が5件未満の場合、HTMLレポートに注記（`"Note: fewer than 5 runs"`）を表示する |

---

## BR-10: DBファイルのデフォルトパス

| ルール | 内容 |
|---|---|
| デフォルト | `./gha-analytics.db`（コマンド実行時のカレントディレクトリ） |
| 上書き | `--db <path>` オプションで任意パスに変更可能 |
| `ui` コマンド | DBファイルが存在しない場合は `"Error: Database file not found: {path}. Run 'gha-report fetch' first."` を表示 |

---

## BR-11: Agent Skills（Claude Code）の配置ルール

| ルール | 内容 |
|---|---|
| ファイルパス | `.claude/skills/gha-analytics.md` |
| フォーマット | Claude Code スキル形式（Markdown、YAML frontmatter あり） |
| インストール方法 | `gh skills install` または Claude Code の設定経由 |
| スキル操作スコープ | `gha-report fetch`・`gha-report report --format json`・DuckDB SQL クエリの実行 |

---

## エッジケース一覧

| ケース | 動作 |
|---|---|
| DBファイルが存在しない状態で `report` を実行 | `AppError.notFound`。`"Run 'gha-report fetch' first."` を表示 |
| GitHub API レート制限（403/429） | `AppError.fetch.rateLimit`。リセット時刻を表示してリトライを促す |
| ネットワーク切断 | `AppError.fetch.network`。接続エラーメッセージを表示 |
| 指定リポジトリが存在しない / アクセス不可（404） | `AppError.fetch.notFound`。リポジトリ名とトークン権限を確認するよう案内 |
| 集計結果が0件（期間内にRunなし） | 空のレポートを返す（エラーではない）。HTMLには "No data found for this period." を表示 |
| `--workflow` 指定のワークフローが存在しない | 同上（0件） |
| DuckDB UI 拡張が未インストール | `AppError.unavailable`。`"INSTALL ui;"` を手動実行する手順を案内 |
