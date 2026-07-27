# リファインドモックアップ — GitHub Actions Workflow Run Analyzer CLI

> Source: `refined-mockups-questions.md` (8 questions, answered and confirmed
> via "Looks correct"). Consumes `inception/user-stories/stories.md`,
> `inception/requirements-analysis/requirements.md`,
> `inception/practices-discovery/team-practices.md`. No `ideation/rough-mockups/`
> wireframes or user-flow exist for this workshop-scope intent (no Ideation
> phase ran) — this artifact is designed directly from the user stories and
> requirements, per this stage's documented fallback.
>
> This is a CLI tool (US5). There are two user-facing surfaces: (1) the
> terminal output of the `collect` and `report` commands, and (2) the
> generated static HTML report (US3, chart.js per `team-practices.md`). There
> is no interactive web app, no server, and no existing design system.

## Screen/Surface 1: `collect`コマンド — ターミナル出力

US1（ワークフローrunデータの収集）、US2（堅牢な収集）、US6（認証情報の取り扱い）、US5（予測可能なCLI）をカバーする。

### 状態: ハッピーパス（Q2=A、レビュアーのイテレーション1で修正済み — 質問ファイルの改訂メモを参照）

```
$ ghworkflow collect --repo owner/repo
Collecting… 340 runs (page 4)
Collected 342 runs. Wrote to .ghworkflow/data.duckdb
```

- 複数ページにわたる収集中、その場で更新される進捗行を1行表示する（US1の段階的進捗ACに対応
  — Q2=Aを文字通り「一切の更新なし」と解釈すると、このMust-Have ACに違反していたため、
  ここでの「最小限」とは、更新が無いという意味ではなく、低ノイズであること（ページごとに
  1行ではなく上書きされる1行）を意味する）。
- 最終行では、run数と、データが書き込まれたDuckDBファイルのパスの両方を報告する（US1の
  出力パスACに対応 — 完了した`collect`実行はすべて、書き込んだファイルを名指しする。これは
  以下の`report`自身の出力パスの挙動と一致する）。

### 状態: 認証失敗（Q3=A、基本的なターミナル状態）

```
$ ghworkflow collect --repo owner/repo
Error: GitHub authentication failed. Set the GITHUB_TOKEN environment
variable to a valid Personal Access Token with Actions read access.
```

- 認証/APIエラーの終了コードで終了する（`team-practices.md`のエラーマッピング規約に従う）。
  即座に失敗し、リトライは行わない（US1 AC3、NFR3に対応）。
- トークンの値をいかなる形でも一切エコーしない（US6 AC2）。

### 状態: 使用方法エラー（repo引数の欠落/不正）

```
$ ghworkflow collect
Error: missing required argument --repo <owner/repo>.
Usage: ghworkflow collect --repo <owner/repo>
```

- APIコールやDuckDBアクセスの前に、使用方法エラーの終了コードで終了する（US5 AC4）。

## Screen/Surface 2: `report`コマンド — ターミナル出力

US3（HTMLレポート）、US4（JSONレポート）、US5（予測可能なCLI）をカバーする。

### 状態: ハッピーパス（Q2=A、最小限の出力）

```
$ ghworkflow report --repo owner/repo
Wrote report/index.html
Wrote report/data.json
```

- 2行：出力ファイルごとに1行ずつ、それぞれのパスを名指しする（US1/US3の出力パスACに
  対応）。レポート生成中のライブ進捗表示はない — レポート生成は既に保存済みのデータを
  読み込むだけであり、高速であることが期待される（FR2.3）。

### 状態: 空のストア（Q3=A）

```
$ ghworkflow report --repo owner/repo
Error: no collected data found for owner/repo. Run `ghworkflow collect
--repo owner/repo` first.
```

- クリーンに終了し（クラッシュしない）、次に実行すべき正確なコマンドを名指しする
  （FR3.5、US3 AC3に対応）。

### 状態: 使用方法エラー

`collect`の使用方法エラーと同じパターン — `--repo`の欠落は、DuckDBに触れる前に使用方法
エラーの終了コードで終了する（US5 AC4）。

## Screen/Surface 3: 生成されるHTMLレポート（`report/index.html`）

US3（HTMLレポート）、FR3.1をカバーする。レイアウト：**ダッシュボードグリッド**（Q1=D）。
デスクトップ専用でレスポンシブブレークポイントはない（Q6=A） — これは内部診断ツールで
あるため、デスクトップ/ラップトップのブラウザビューポートを前提とする。

```
+----------------------------------------------------------+
| GitHub Actions Workflow Run Analyzer — owner/repo         |
| Generated: 2026-07-25T00:00:00Z                           |
+----------------------------------------------------------+
| [Duration Trend]        | [Success / Failure Rate]       |
| line chart, runs over   | stacked bar or pie chart        |
| time, duration on Y     |                                  |
+----------------------------------------------------------+
| [Re-run Frequency]      | [Trigger Type Breakdown]        |
| bar chart, re-run       | pie / donut chart               |
| counts by run           |                                  |
+----------------------------------------------------------+
| Runs                                                       |
| table: run ID | trigger | conclusion | duration | re-runs  |
| ... (all collected runs, most recent first)                |
+----------------------------------------------------------+
```

- 上部バナー：リポジトリ名 + `generatedAt`タイムスタンプ（JSONレポートの`generatedAt`
  フィールドと一致する。US4 AC3 — 両方の出力は同一のデータスナップショットから生成される）。
- 4つのFR3.1メトリクス（Duration Trend、Success/Failure Rate、Re-run Frequency、
  Trigger-Type Breakdown）を2x2グリッドで並べ、それぞれ独自のchart.jsキャンバスとする。
- グリッドの下にrunsテーブルを配置する — チャートの元になっている生データであり、
  ユーザーはDuckDBに再クエリすることなく個々のrunを確認できる。
- チャート種別のマッピング（Q4=A）：
  - Duration Trend → 折れ線グラフ（X軸：runのタイムスタンプ、Y軸：所要時間）
  - Success/Failure Rate → 積み上げ棒グラフまたは円グラフ（success対failure対cancelled）
  - Re-run Frequency → 棒グラフ（再実行回数のバケット）
  - Trigger-Type Breakdown → 円/ドーナツグラフ（push / pull_request / schedule / other）

### 状態: success 0件/全キャンセルのデータ（Q3=A + US3のゼロ除算安全AC）

- Success/Failure Rateチャートは、エラーやゼロ除算を起こすのではなく、0%/0%/100%キャンセルの
  有効なセグメンテーションを描画する（US3のゼロデータ境界ACに対応）。この場合、レポート生成
  時に特別なターミナルメッセージは生成されず、レポート自体が正しくレンダリングされることの
  みが求められる — Q3の「基本3状態」というスコープでは、これは個別のCLIメッセージではなく、
  レポート自体のレンダリング正当性要件として扱われる。

## Screen/Surface 4: JSONレポート（`report/data.json`）

US4をカバーする。整形済みで、HTMLレポートと並んで固定のファイル名を持つ（Q7=A）。
トップレベルの構造（US4 AC3）：

```json
{
  "runs": [
    { "id": 123, "trigger": "push", "conclusion": "success", "durationMs": 45000, "reRunCount": 0 }
  ],
  "summary": {
    "successRate": 0.92,
    "failureRate": 0.05,
    "cancelledRate": 0.03,
    "averageDurationMs": 52000
  },
  "generatedAt": "2026-07-25T00:00:00Z"
}
```

ファイル自体を除けば、開発者向けのUIは存在しない — 整形され予測可能な構造そのものが
開発者体験である（Q7=A）。

## 引き継がれた前提条件・未解決事項

- 正確なHTMLレポートのファイル名（`report/index.html`）とJSONのファイル名
  （`report/data.json`）は例示にすぎない。正確な出力ディレクトリ/命名規則は
  Application Design / Functional Designの決定事項であり、ここで固定するものではない。
- [assumption] ターミナルでの色使い（例：エラーに赤）は許容されると想定するが、必須では
  ない。いかなるNFRやストーリーもカラー出力を義務付けておらず、色なし環境（CIログ、
  パイプ出力）でもプレーンテキストで完全に読める必要がある。

## Review

**Reviewer:** aidlc-product-lead-agent

**Verdict: READY**

イテレーション1はNOT-READYと判定された：`collect`のハッピーパスのモックアップが、
確認済みのMust-HaveであるUS1の2つのACを欠落させていた — 完了時のDuckDBファイルパスの出力と、
複数ページ収集中の段階的な進捗表示である（両方とも、当初の文言のQ2=Aと矛盾していた）。
上記の「Screen/Surface 1」（その場で上書きされる進捗行、およびDuckDBのパスを示す最終行）と、
`interaction-spec.md`の`CollectResultLine`コンポーネント（`in-progress`状態、`dbPath`/
`runningCount`/`pageNumber`のプロパティ）で修正した。この修正は、
`refined-mockups-questions.md`のQ2の下に改訂メモとして記録されている。

イテレーション2では、両方の修正をstories.mdのUS1のACに照らして逐語的に再検証し、新たな
矛盾が生じていないことを確認した（この修正はQ2の低ノイズという意図 — ページごとの
スクロールではなく上書きされる1行 — を依然として尊重しており、レポート生成は既に
保存済みのデータのみを読む（FR2.3）ため、手を加えられていない`report`の進捗表示なしの
ハッピーパスも引き続き妥当である）。FR3.1の4つのHTMLレポートメトリクス、US3/US5/US6の
AC、Carried-ForwardのHTMLレポートIAに関するメモ、`design-system-mapping.md`/
`accessibility-checklist.md`におけるQ5/Q8のスタブ/ベストエフォートのスコープ決定はすべて、
創作されたスコープなく正確かつトレーサブルに表現されていることが確認された。
Delivery Planningの前にフォローアップは不要。
