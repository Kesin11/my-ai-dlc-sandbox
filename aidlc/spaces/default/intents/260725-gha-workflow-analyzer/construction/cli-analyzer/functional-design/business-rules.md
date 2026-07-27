# ビジネスルール — Unit: cli-analyzer

> ソース: `functional-design-questions.md`。`domain-entities.md`、
> `requirements.md`、`application-design/component-methods.md`、
> `inception/units-generation/unit-of-work-story-map.md`（このUnitが従う
> USの実装順序を固定する: US5 → US1 → US2、そしてUS3 → US4；US6は
> 順序立ったステップではなくUS1に対する横断的な制約である — 以下のBRは
> そのマップの番号付けに従って個々のUS/AC番号を引用する）を利用する。

## 収集ルール（Collector）

- **BR1（重複排除、Q7）:** あるrunが「既に収集済み」であるのは、その
  `id`が対象リポジトリのDuckDBストア内に存在する場合、かつその場合に
  限る — スコープはリポジトリごとのクエリ形状であって、リポジトリ
  ごとの正しさではない（`id`はグローバルに一意）。`Collector`は、
  `id`が既に存在するrunを再取得したり再永続化したりすることは決して
  ない（FR1.5）。
- **BR2（リトライ境界）:** リトライは429（レートリミット）と一時的な
  ネットワークエラーにのみ適用され、指数バックオフで最大3回まで
  （NFR3のテスト可能な境界）。401/403/404は決してリトライしない —
  明確なメッセージとともに即座に失敗する（US2 AC2）。正確な
  バックオフの遅延/乗数/上限値はNFR Requirements/NFR Designに
  委ねられる（`requirements.md`に記載された先送りに従う）；この
  ステージではリトライの*回数*とリトライ可能/フェイルファストの
  分類のみを固定する。
- **BR3（ページネーションの完全性）:** 利用可能なすべてのGitHub API
  ページが取得されるまで、収集は完了とみなされない — 部分ページの
  結果が完全なデータセットであるかのように永続化されることは決して
  ない（US1 AC5）。
- **BR4（トークンの機密性）:** `GITHUB_TOKEN`は、リトライ/失敗パスを
  含め、いかなる`CollectError`メッセージ、ログ行、ターミナル出力にも
  一切現れない（US6 AC2、NFR2）。

## ストレージルール（WorkflowRunRepository）

- **BR5（トランザクショナルな書き込み）:** `saveRuns`は1ページ分の
  新規runs（およびネストしたジョブ/ステップデータ）を単一の
  トランザクションで永続化する — 部分ページの書き込みによって、
  あるページのrunsの一部だけが記録され残りが記録されないという
  状態がストアに残ることは決してない。
- **BR6（upsert不要）:** `Collector`は`saveRuns`を呼び出す前に既収集
  済みのrun IDをフィルタアウトするため（BR1）、ストレージ層は
  競合/upsertロジックを一切必要としない — `saveRuns`が受け取る
  すべての行は新規であることが保証されている。
- **BR17（collect中のストレージ障害、レビュアー指摘1）:**
  `collectRuns`中に`findExistingRunIds`または`saveRuns`が
  `Err(StorageError)`を返した場合、`Collector`はそれをリトライ
  （BR2のリトライ範囲はAPI呼び出しのみであり、ストレージには
  適用されない）したり黙って破棄したりせず、`CollectError`の
  `StorageError`バリアント（固定`CollectError`ユニオンへの拡張 —
  `domain-entities.md`参照）としてそのまま伝播する。
  `findExistingRunIds`のストレージ障害は、いかなるページが取得
  される前にも収集を中断する（部分的な重複排除状態なし）；
  `saveRuns`のストレージ障害は、現在のページのデータがすでに
  取得済みだが永続化されていない状態で中断する — そのページの
  メモリ内`newRuns`は破棄され、BR5のトランザクション保証
  （部分ページが決してストアに到達しないこと）と整合している。

## レポーティングルール（Reporter）

- **BR7（空ストアゲート、FR3.5）:** `queryRunsByRepo`がゼロ行を
  返した場合、`Reporter`は即座に`Err(EmptyStoreError)`を返す —
  HTMLもJSONもファイルは書き込まれず、集計計算も一切試行されない
  （悪い結果を計算してから隠すのではなく、いかなるゼロ除算パスも
  完全に回避する）。
- **BR18（report中のストレージ障害、レビュアー指摘2）:**
  `generateReports`中に`queryRunsByRepo`が`Err(StorageError)`を
  返した場合、`Reporter`はそれを`ReportError`の`StorageError`
  バリアント（固定`EmptyStoreError | UsageError`ユニオンへの拡張 —
  `domain-entities.md`参照）としてそのまま伝播し、`EmptyStoreError`
  にラベル変更されることは決してない（BR7は真のゼロ行ケース専用）。
  `CliRunner`はこのバリアントを`ExitCode.StorageError`にマッピング
  し、HTML/JSON書き込み失敗に使われるレポート生成エラーコードとは
  区別する（BR16）。
- **BR8（ゼロバケットのパーセンテージ、Q5）:** 計算されるいかなる
  パーセンテージフィールド（success/failure/cancelledレート）に
  ついても、run総数が`> 0`だが特定のバケットのカウントが`0`の場合、
  そのバケットは文字通り`0%`としてレンダリングされる — 決して
  `N/A`や空白にはならない。`N/A`はレポート全体が空ストアである
  ケース（BR7）専用であり、空でないレポート内の個々のバケットには
  適用されない。
- **BR9（独立したフォーマットの書き込み）:** HTMLとJSONの生成は
  独立して試行される；一方のフォーマットの書き込み失敗は
  `ReportOutcome`内のそのフォーマット自身の`Result`に記録され、
  他方のフォーマットの試行を妨げたり隠したりすることは決してない
  （US4 AC2、FR3.3 — `component-methods.md`の`ReportOutcome`で
  すでに型レベルで固定済み；このルールはそのビジネスレベルでの
  再表明である）。
- **BR10（success/failure/cancelledは3つの区別されたバケット、
  Q2）:** `cancelled`はいかなる集計においても`failure`に折り込まれる
  ことは決してない — すべてのパーセンテージ内訳は、2つではなく
  ちょうど3つのバケットにわたって`successPct + failurePct +
  cancelledPct = 100%`（浮動小数点の丸め誤差の範囲内）となる。
- **BR11（再実行頻度の定義、Q3）:** 再実行頻度は`(reRunCount > 0の
  runの数) / (run総数)`として計算される — run一件あたりの平均
  再実行回数の指標ではなく、影響を受けたrunの割合の指標である。
  この1つの定義のみが示される（Q3 = A、「両方」の選択肢ではない）。
- **BR12（トリガー内訳は閉じた集合、Q4）:** トリガータイプの内訳は
  常に`domain-entities.md`の`TriggerBreakdown`型で固定された
  ちょうど4つのバケット（`push`、`pull_request`、`schedule`、
  `other`）を報告する — 動的/オープンエンドなカテゴリリストは
  ない。明示的に名付けられていないGitHubイベントタイプはすべて
  `other`に折り込まれる。
- **BR13（所要時間トレンドのグルーピング、Q1）:** 所要時間トレンドの
  系列は`(date, workflowName)`ペアでグルーピングされ、全収集履歴に
  わたって（ローリングウィンドウなし）その日付とワークフロー名を
  共有するすべてのrunの`durationMs`の平均として計算される。N個の
  区別されたワークフロー名を持つリポジトリは、1つの結合された系列
  ではなくN個のトレンド系列を示す。
  **改訂（レビュアー指摘1）:** `date`は`WorkflowRun.startedAt`
  （実在し永続化されたタイムスタンプ — `domain-entities.md`の
  `startedAt`拡張参照）のカレンダー日付部分（`YYYY-MM-DD`）であり、
  実行ごとに一意な合成キーではない — 元の実装の`run-<id>`キーでは
  どのグループも1件以上のrunを含むことがなく、`meanDurationMs`は
  すべてのケースで単一のrunの`durationMs`に退化していた。
  `html-report.ts`は結果として得られる日付ラベルを辞書式ではなく
  時系列（`Date.parse`ベース）でソートするため、run数が複数桁に
  なってもチャートのX軸の順序がかき乱されることはもうない。
- **BR14（決定論的な出力、tier-3テスト戦略）:** 同じ基底のDuckDB
  データが与えられた場合、`report`の呼び出しを繰り返すと、
  `generatedAt`タイムスタンプフィールドを除いてバイト単位で
  同一のHTML/JSON出力が生成される — 行の順序と浮動小数点の
  フォーマットは決定論的でなければならない（`team-practices.md`の
  スナップショットテスト戦略に準拠）。

## CLI境界ルール（CliRunner）

- **BR15（ディスパッチ前の失敗）:** 引数検証の失敗（`--repo`欠如、
  不正な形式のowner/repo文字列）は、`Collector`/`Reporter`が呼び
  出される前に検出されusageエラーの終了コードにマッピングされる
  （US5 AC4） — 不正な呼び出しに対して部分的な収集やレポートの
  試行は行われない。
- **BR16（部分的なレポート失敗時の終了コードの優先順位）:**
  `handleReport`が`outcome.html`を`Err`、`outcome.json`を`Ok`と
  観測した場合（あるいはその逆）でも、プロセスはレポート生成
  エラーコードで終了する — 両方が常に試行されるとしても（BR9）、
  成功には両方のフォーマットの成功が必要である。
