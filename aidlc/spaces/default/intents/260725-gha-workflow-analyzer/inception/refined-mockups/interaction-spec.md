# インタラクション仕様 — GitHub Actions Workflow Run Analyzer CLI

> Source: `refined-mockups-questions.md`, `mockups.md`. Format per
> `.claude/knowledge/aidlc-design-agent/component-spec-template.md`. Consumes
> `inception/user-stories/stories.md`, `inception/requirements-analysis/requirements.md`.

## CLIインタラクションパターン

US1、US2、US3、US5をカバーする。モーダル、ウィザード、段階的開示はない — CLIは単一実行・
非対話型のコマンド表面である（US5の「予測可能でスクリプト化しやすい」という要件による）。
インタラクションは、引数解析、1回の同期実行、1つの終了結果（成功または特定の失敗カテゴリ）、
そして終了に限定される。

| パターン | 適用対象 | 動作 |
|---|---|---|
| 使用方法エラー時のフェイルファスト | `collect`、`report` | ネットワーク/DBアクセスの前に引数を検証する。使用方法エラーの終了コードと、欠落/不正な引数を示すメッセージを添えて終了する（US5 AC4） |
| リトライしてから報告 | `collect` | 429エラーや一時的なネットワークエラー時、指数バックオフで最大3回まで無言でリトライする（US2 AC1）。メッセージが出るのはリトライを使い果たした後のみで、リトライ試行ごとのノイズは出さない（Q2=Aの最小限出力の方針と整合） |
| その場での進捗表示 | `collect` | 複数ページにわたる収集中は、上書きされる1行の進捗表示を用いる（US1の段階的進捗AC）。ページごとに1行ずつではない — これはレビュアーの1回目の指摘後に修正された、Q2=Aの「最小限」という解釈である（質問ファイルの改訂メモを参照） |
| ターミナルサマリー | `collect`、`report` | それぞれ最終的なサマリー行を正確に1行ずつ出力する（`collect`はさらに書き込んだDuckDBのパスを示し、`report`は出力ファイルごとに1行を示す） — ページごとのスクロール出力は行わない |

## コンポーネント: Collect Progress/Result Line

| フィールド | 値 |
|---|---|
| コンポーネント | CollectResultLine |
| 説明 | `collect`実行完了後の最終的なターミナル出力行 |
| カテゴリ | feedback |

### 状態

| 状態 | 説明 | トリガー |
|---|---|---|
| in-progress | ページ送り中に表示される、上書きされる進捗行 | 1ページ分の結果が取得され、まだ残りがある |
| success | 収集完了、N件のrunを収集済み | エラーなく収集が完了する |
| auth-error | トークンが未設定またはGitHub APIに拒否された | GitHub APIからの401/403、または`GITHUB_TOKEN`未設定 |
| usage-error | 必須CLI引数が欠落/不正 | 引数解析が失敗する |
| retry-exhausted | 429/一時的エラーへの3回のリトライがすべて失敗 | リトライループが成功せずに尽きる |

### プロパティ / 入力

| プロパティ | 型 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| runningCount | number | はい（in-progress状態のみ） | — | 上書きされる進捗行に表示される現在の累計 |
| pageNumber | number | はい（in-progress状態のみ） | — | 進捗行に表示される現在のページ番号 |
| runCount | number | はい（success状態のみ） | — | 今回の実行で新たに収集されたrunの総数 |
| dbPath | string | はい（success状態のみ） | — | データが書き込まれたDuckDBファイルのパス |
| errorMessage | string | はい（エラー状態のみ） | — | 人間が読める、トークンを漏らさないエラーテキスト |

### レスポンシブ動作

該当なし — ビジュアルレイアウトではなくターミナルテキスト出力である（Q6=A、デスクトップ
専用スコープはHTMLレポートに適用されるものであり、CLI自体にはレスポンシブという概念がない）。

### アクセシビリティ

| 要件 | 実装 |
|---|---|
| スクリーンリーダー | プレーンなstdout/stderrテキスト。テキスト自体に含まれない意味をANSIのみ（例：色）で伝えることはない |
| コントラスト | 該当なし（ターミナル、ユーザー自身のテーマが適用される） |

### 使用例

```
Collecting… 340 runs (page 4)
Collected 342 runs. Wrote to .ghworkflow/data.duckdb
```
```
Error: GitHub authentication failed. Set the GITHUB_TOKEN environment
variable to a valid Personal Access Token with Actions read access.
```

---

## コンポーネント: Report Result Line

| フィールド | 値 |
|---|---|
| コンポーネント | ReportResultLine |
| 説明 | `report`実行完了後の最終的なターミナル出力 |
| カテゴリ | feedback |

### 状態

| 状態 | 説明 | トリガー |
|---|---|---|
| success | HTMLとJSONの両方が書き込まれた | 両フォーマットがエラーなく生成される |
| partial-write | 一方のフォーマットは書き込まれ、もう一方は失敗 | 一方のフォーマットのライターが例外を投げる（ディスク満杯、権限不足） — もう一方のフォーマットの生成は独立して完了する（FR3.3/US4 AC2に対応） |
| empty-store | 対象リポジトリの収集済みデータが存在しない | DuckDBに対象リポジトリの行が0件 |
| usage-error | 必須CLI引数が欠落/不正 | 引数解析が失敗する |

### プロパティ / 入力

| プロパティ | 型 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| htmlPath | string | はい（success/partial） | — | HTMLレポートが成功した場合に書き込まれたパス |
| jsonPath | string | はい（success/partial） | — | JSONレポートが成功した場合に書き込まれたパス |
| errorMessage | string | はい（エラー状態のみ） | — | 人間が読めるエラーテキスト |

### 使用例

```
Wrote report/index.html
Wrote report/data.json
```
```
Error: no collected data found for owner/repo. Run `ghworkflow collect
--repo owner/repo` first.
```

---

## コンポーネント: HTML Report Dashboard Grid

| フィールド | 値 |
|---|---|
| コンポーネント | ReportDashboard |
| 説明 | 生成されるHTMLレポートの最上位レイアウト — 2x2のメトリクスグリッド + runsテーブル（Q1=D） |
| カテゴリ | layout |

### 状態

| 状態 | 説明 | トリガー |
|---|---|---|
| default | 収集済みのrunデータによる通常のレンダリング | DuckDBストアにデータが存在する |
| zero-activity | 収集済みの全runがキャンセルされている（成功/失敗なし） | success 0件、failure 0件、cancelled N件 |

### プロパティ / 入力

| プロパティ | 型 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| repoName | string | はい | — | バナーに表示されるowner/repo |
| generatedAt | string (ISO 8601) | はい | — | バナーに表示されるタイムスタンプ。JSONレポートの`generatedAt`と一致する |
| runs | array | はい | — | 4つのチャートとrunsテーブルすべてを支えるデータ |

### レスポンシブ動作

| ブレークポイント | 動作 |
|---|---|
| デスクトップ（任意の幅） | 固定の2x2グリッドレイアウト。折り返しルールは定義しない（Q6=A — デスクトップ専用スコープであり、モバイル/タブレットのブレークポイントはない） |

### アクセシビリティ

| 要件 | 実装 |
|---|---|
| ARIAロール | ダッシュボード全体を`role="main"`で囲む。各チャートのコンテナは`role="img"`とし、チャート名を示す`aria-label`を付与する（例：「Duration trend over time」） |
| キーボード操作 | 該当なし — 静的に生成されたページであり、ブラウザ自体のスクロール/ズーム以外に操作可能なコントロールはない |
| コントラスト比 | チャートのラベル/凡例テキストに対するベストエフォートの可読なコントラスト（Q5=B — このスコープでは正式なWCAG AA監査は不要） |
| スクリーンリーダー | ベストエフォートのみ：チャートの`aria-label`はチャート名を示すが、**チャートコンテンツに対するアクセシブルなデータテーブル代替は提供しない**（Q5=B — 明示的かつ合意済みのトレードオフ。別掲のRunsテーブルは同じ基礎データを表形式で公開することで部分的にこれを補うが、各チャート個別に専用設計されたアクセシブルな等価物ではない） |
| フォーカス管理 | 該当なし — ダッシュボード自体に操作可能・フォーカス可能なコントロールはない |

### 使用例

完全なレイアウト図は`mockups.md`の「Screen/Surface 3」を参照。

---

## コンポーネント: Runs Table

| フィールド | 値 |
|---|---|
| コンポーネント | RunsTable |
| 説明 | ダッシュボードグリッドの下に配置される、収集済み全runの表形式リスト |
| カテゴリ | display |

### 状態

| 状態 | 説明 | トリガー |
|---|---|---|
| populated | 収集済みrunごとに1行 | runが存在する |
| empty | （実運用では到達しない — ストアが空の場合`report`はレンダリング前に終了する。FR3.5参照） | — |

### プロパティ / 入力

| プロパティ | 型 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| rows | array | はい | — | `{ id, trigger, conclusion, durationMs, reRunCount }[]`、最新のものが先頭 |

### アクセシビリティ

| 要件 | 実装 |
|---|---|
| ARIAロール | ネイティブな`<table>`と`<thead>`/`<tbody>`を使用 — ARIAテーブルロールによる代替は不要 |
| スクリーンリーダー | 列見出しには`<th scope="col">`を使用し、支援技術が各セルの列コンテキストを読み上げられるようにする |
| コントラスト比 | ベストエフォートのみ（Q5=B） |

### 使用例

| Run ID | Trigger | Conclusion | Duration | Re-runs |
|---|---|---|---|---|
| 123 | push | success | 45s | 0 |
