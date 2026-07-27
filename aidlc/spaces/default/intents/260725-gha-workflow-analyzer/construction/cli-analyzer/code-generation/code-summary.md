# コードサマリー — Unit: cli-analyzer

> `code-generation-plan.md`に基づき生成（全12ステップ完了）。

## 作成/変更されたファイル

**ソース (`src/`):**
- `src/domain/types.ts` — ドメイン型（`WorkflowRun`、`startedAt`含む、`JobTiming`、`StepTiming`、`RepoRef`）、エラーユニオン（`CollectError`、`EmptyStoreError`、`ReportError`、`HtmlWriteError`、`JsonWriteError`、`StorageError`）、集計ビュー型
- `src/store/workflow-run-repository.ts` — DuckDBを利用した`WorkflowRunRepository`（`findExistingRunIds`、`saveRuns`、`queryRunsByRepo`）
- `src/collector/retry.ts` — 手書きのリトライ/バックオフヘルパー（基本500ms、2倍の乗数、合計4回の試行）
- `src/collector/collector.ts` — `Collector.collectRuns`（ページネーション、重複排除、リトライ分類、トークンの取り扱い）
- `src/report/aggregates.ts` — 4つのレポート集計計算
- `src/report/html-report.ts` — chart.jsのダッシュボードグリッドHTMLレポートライター
- `src/report/json-report.ts` — JSONレポートライター
- `src/report/reporter.ts` — `Reporter.generateReports`
- `src/cli/exit-code.ts` — `ExitCode`列挙型（`Success=0, Usage=1, ApiError=2, StorageError=3, ReportError=4`）
- `src/cli/cli-runner.ts` — `CliRunner.run`（commanderの配線、`handleCollect`/`handleReport`）
- `src/cli/index.ts` — binエントリポイント

**テスト (`tests/`):**
- `tests/store/workflow-run-repository.test.ts` — 実際の組み込みDuckDB（一時ファイル）、モックなし
- `tests/collector/collector.test.ts` — `msw`によるHTTP境界モック
- `tests/report/reporter.test.ts` — ゴールデンファイルスナップショットテスト、`generatedAt`/順序を正規化
- `tests/cli/cli-runner.test.ts` — 終了コードと出力形式のテスト

**設定/ドキュメント:**
- `package.json`、`tsconfig.json`、`.env.example`（以前の部分的なステップ1から既存、正しいことを確認済み）
- `biome.json`（既存のスキーマバージョンのバグを修正: `includes` → `include`）
- `vitest.config.ts`
- `README.md`（インストール、`GITHUB_TOKEN`のセットアップ、`collect`/`report`の使用方法）

## 主要な実装上の判断

1. **`WorkflowRunRepository`をコンストラクタ時点で1つの`RepoRef`に束縛** — `component-methods.md`に基づく`saveRuns(runs: WorkflowRun[])`にはリポジトリのパラメータがなく、`WorkflowRun`にはowner/repoのフィールドが含まれていない。CLI呼び出しごとに1つのリポジトリインスタンスを1つの`(owner, repo)`にスコープすることで、固定のメソッドシグネチャを変更せずにこれを解決している。
2. **`durationTrend`のデートバケット**は、`WorkflowRun.startedAt`（実在し永続化されたISO-8601タイムスタンプフィールド、下記の「改訂メモ」参照 — これはレビュー後に修正されたもの。以前は実行ごとに一意な合成キーを使用しており、それはバグだった）のカレンダー日付部分（`YYYY-MM-DD`）を使用する。
3. **ページネーションの完了判定**は、ページ長のヒューリスティックではなくGitHubの`total_count`を使用 — より正確でテスト可能。
4. **`duckdb`と`chart.js`は実行時に`createRequire`経由でロード**（型はtype-onlyインポート経由） — これらのCJS/exports-mapの形状は`NodeNext` ESM下で静的解析できないため、ビルド済みバイナリのエンドツーエンドのスモークテストで捕捉。
5. リトライ/バックオフは`Collector`内の小さな直接実装ヘルパーであり、`tech-stack-decisions.md`に従い外部リトライライブラリは使用しない。

## テストカバレッジ概要

Minimalテスト戦略（`team.md`のTesting Postureに準拠）: 23/23テスト成功 — store 5件（実際の組み込みDuckDB）、collector 6件（`msw`によるHTTPモック）、report 6件（ゴールデンファイルスナップショットに加え、レビュー後に追加した新規BR13マルチラングルーピングの回帰テストとStorageError伝播テスト）、CLI 6件（終了コード/出力形式に加え、レビュー後に追加した新規StorageError終了コードテスト）。レビュー後の修正パスで追加されたテストの詳細は「改訂メモ」を参照。

## 計画からの逸脱

上記の記載済み実装判断以外にはなし — 全12計画ステップが仕様通りに実行済み（レビューで2件の実装バグが見つかり、生成後に修正されている。「改訂メモ」参照）。

## 検証

- `npx tsc --noEmit` — クリーン
- `npx biome check src tests` — クリーン
- `npx vitest run` — 23/23成功（レビュー後の件数。「改訂メモ」参照）
- `npx tsc -p tsconfig.json`（ビルド） — クリーン
- ビルド済み`dist/cli/index.js`の手動スモークテスト: usageエラー、不正な`--repo`、認証失敗、空ストア、`collect`から`report`へのフルハッピーパスすべてが`mockups.md`と完全に一致し、終了コードも正しい。

## レビュー

**レビュアー:** aidlc-architecture-reviewer-agent

**判定: NOT-READY**

独立して検証済み: `npx tsc --noEmit`クリーン、`npx biome check src tests`クリーン、
`npx vitest run` 20/20成功（store 5件 / collector 6件 / report 4件 / cli 5件、
主張された内訳と一致）。主張2（トークンが漏洩しない — `src/`全体のgrepと
`collector.test.ts`の明示的なアサーションで確認）、4（レイヤー境界のインポート —
grepで確認; `reporter.ts`の`@octokit`のヒットはインポートではなくコメントのみ）、
1（`WorkflowRunRepository`の束縛済み`RepoRef`コンストラクタ — `component-methods.md`の
109〜115行にある固定シグネチャ`saveRuns(runs: WorkflowRun[])`に手を加えていないことを確認）、
3（リトライ定数500ms/2倍/合計4回、401/403/404での即時失敗 — `retry.ts`/`collector.ts`と
`reliability-requirements.md`に照らして確認）、および5（neverthrowの`Result`は
`CliRunner`でのみアンラップされる — 確認済み）はすべて成立している。しかし、以下の
2件の指摘は準備完了をブロックするに十分な重大性を持つ。

### 指摘1（高） — BR13の所要時間トレンド集計が実際には実装されていない；ビジネスルールとそれが満たすと主張しているモックアップに違反している

- `src/report/aggregates.ts:57-59`（`dateKeyFromId`）: `computeDurationTrend`
  （`aggregates.ts:25-48`）に渡される「date」キーは`run-${run.id}`であり、
  *実行ごと*に一意な文字列で、2つの実行間で共有されることは決してない。
  `business-rules.md`のBR13は「同じ日付とワークフロー名を共有するすべての実行の
  `durationMs`の平均として計算された`(date, workflowName)`ペアでのグルーピング」
  を要求している。実行ごとに一意なキーでは、どのグループも1件以上の実行を
  含むことはなく、`aggregates.ts:42`の`meanDurationMs`はすべてのケースで
  単一の実行自身の`durationMs`に退化してしまう — 「平均」計算はワークフロー
  あたり複数の実行があるどのリポジトリに対してもデッドコードであり、この
  集計は実際には時間経過に沿った傾向を全く示さない。
- これは`mockups.md` Screen 3の明示的なチャート仕様（`mockups.md:127`）
  「Duration Trend → 折れ線グラフ（**X: 実行タイムスタンプ**、Y: 所要時間）」
  も破る。出力のどこにもタイムスタンプは存在せず、X軸のラベルは合成された
  `run-<id>`文字列（`html-report.ts:107`、`buildChartData`の`dates`配列）
  である。
- 悪化させているバグ: `html-report.ts:107`はこれらの合成ラベルを
  `Array.from(...).sort()`でソートしている、つまり辞書式の文字列ソートである。
  9件を超える実行があるリポジトリでは、`"run-100"`は`"run-99"`より前に
  ソートされる（辞書式では`'1' < '9'`）ため、ID桁数が2桁から3桁に達すると
  チャートのX軸は実行ID順にすらなっておらず、ましてや時系列順にもなって
  いない。
- これは回避不可能なギャップではなく、回避可能だったギャップである:
  `collector.ts:207-210`はすでに`raw.run_started_at`/`raw.updated_at`を
  実際のタイムスタンプ（`durationMs`の算出に使われる`startedAt`）にパース
  しているが、その値を永続化せず破棄している。`domain-entities.md`と
  `project.md`自体の学習済みルール（「Construction設計ステージは、真の
  ギャップが表面化した場合、固定されたapplication-design型を型形状のみの
  追加で拡張できる」）は、まさにこの状況に対する前例をすでに確立している
  — この同じコードベース内で2回（Q1に基づき`WorkflowRun`に`workflowName`を
  追加；BR17/指摘1に基づき`CollectError`に`StorageError`を追加）— にも
  かかわらず、実データが破棄時点ですでに手元にあったにもかかわらず、
  実際の日付/タイムスタンプフィールドを追加するためにここでは適用されて
  いなかった。
- `code-summary.md`の判断#3は合成キーが使われていることを記載しているが、
  それをタイムスタンプフィールド欠如への回避策としてのみ位置づけており、
  BR13を破壊する回帰としては扱っておらず、「計画からの逸脱」（「上記の
  記載済み実装判断以外にはなし」と記載）で質問や指摘として表面化されて
  いない。`reporter.test.ts`のハッピーパステスト（`reporter.test.ts:81-108`）
  は4つの`<canvas>`タグが存在することとJSON/HTML形状のスナップショットを
  チェックするだけで、3つのフィクスチャ実行すべてが1つの`workflowName`を
  共有しており、グルーピング/平均の挙動については何もアサートしていない
  ため、このギャップを一切実行（あるいは検出）せずに些細に通過してしまう。

### 指摘2（中） — `Reporter.generateReports`が真のストレージ障害に対して`EmptyStoreError`種別を暗黙のうちに使い回している；未文書化・未テスト

- `reporter.ts:44-51`: `queryRunsByRepo`が`Err(StorageError)`を返した場合
  （例: ロック/破損したDuckDBファイル、権限エラー）、コードは
  `Err({ kind: 'EmptyStoreError', message: 'Could not read collected data for
  ...: <underlying storage message>' })`を返す — つまり、実際の
  「ストアの行数がゼロ」というケース（BR7）で使われるのと同じ`kind`に
  ストレージ障害をラベル変更しており、`kind`が言っていることとメッセージが
  言っていることが食い違うオブジェクトを生成している。
- `component-methods.md:69`は`generateReports`のエラーユニオンを
  正確に`EmptyStoreError | UsageError`（ストレージのバリアントなし）と
  固定しているが、これは`Collector.collectRuns`が直面し、Functional Design
  が`CollectError`に対して適切に解決した（ユニオンを実際の`StorageError`
  バリアントで拡張する、BR17）のと同種のギャップである。`Reporter`にも
  同じ選択肢とお手本があったが、代わりに異なるメッセージで既存の`kind`
  を再利用し、`EmptyStoreError | UsageError`を正直に名付けられた4番目の
  バリアントで拡張することをしなかった。
- このパスは`business-rules.md`、`business-logic-model.md`、
  `domain-entities.md`、このファイルの「主要な実装上の判断」/「計画からの
  逸脱」セクションのどこにも記載されておらず、いかなるテストにもカバーされて
  いない — `reporter.test.ts`は`queryRunsByRepo`の失敗を一度もシミュレート
  しておらず、ゼロ行のケースとI/O書き込み失敗のみをシミュレートしている。
  `CliRunner.printReportOuterError`（`cli-runner.ts:183-186`）は依然として
  `ReportError`で終了する（`kind !== 'UsageError'`のため）ので、これは
  クラッシュしたりエラーを黙って握りつぶしたりはしないが、`report`で
  実際のストレージ障害に遭遇したユーザーは、`mockups.md`にある固定の
  空ストアテキストと一致しないメッセージを持つ、内部的に「空ストア」と
  ブランド付けされたエラーオブジェクトを目にすることになる。この状況は
  `mockups.md`が全く記述していないものである。

### READYになる前に変更が必要な事項

1. `WorkflowRun`に実際の永続化されたタイムスタンプフィールド（例:
   ISO日付の`startedAt: string`、`collector.ts`がすでにパースしていて
   現在は破棄している値から取得）を持たせ、BR13と`mockups.md` Screen 3の
   「X: 実行タイムスタンプ」に従って`computeDurationTrend`を実際の
   カレンダー日付でグルーピングする — スキーマ/マイグレーション、
   `queryRunsByRepo`/`saveRuns`のマッピング、結果として得られるラベルの
   （辞書式ではなく）時系列ソートを含む。同じ日付/workflowNameを共有する
   複数の実行を含む少なくとも1つの`reporter.test.ts`のケースを追加し、
   平均が実際に複数の実行にわたって平均化されていることをアサートする。
2. `Reporter.generateReports`のエラーユニオンを（`CollectError`の前例に
   倣って）実際の`StorageError`形状のバリアントで拡張するか、あるいは
   最低限、現在の`EmptyStoreError`へのラベル変更という選択を
   `business-rules.md`/`domain-entities.md`に明示的な判断として文書化し、
   `Reporter`と`CliRunner`を通した`queryRunsByRepo`失敗パスを実行する
   テストを追加する。

他に指摘なし。このサマリーで主張されているそれ以外の内容（ファイル一覧、
レイヤー境界、リトライ/バックオフの定数、トークンの取り扱い、neverthrowの
規律、BR7/BR8/BR9/BR10/BR15/BR16、テスト件数/戦略、検証コマンド）はすべて
実際のソースに照らして確認され、成立している。

## 改訂メモ

上記の2件のブロッキングレビュー指摘に対する修正を適用済み。`## レビュー`
セクションは履歴記録としてそのまま残す — このセクションは修正後の現在の
状態を記載する。

### 指摘1（BR13の所要時間トレンド集計） — 修正済み

- **`src/domain/types.ts`:** `WorkflowRun`を`startedAt: string`（ISO-8601
  タイムスタンプ）で拡張 — `workflowName`（Q1）や`StorageError`（BR17）
  と同じ前例に倣った型形状のみの追加。`domain-entities.md`に文書化。
- **`src/collector/collector.ts`（`attachJobs`）:** `durationMs`の算出後に
  破棄していた`run_started_at`/`updated_at`のパース済み値を、
  `startedAt`として（`Date.parse` + `toISOString`で実際のISO文字列に
  正規化して）捕捉するように変更。
- **`src/store/workflow-run-repository.ts`:** スキーマに
  `started_at VARCHAR NOT NULL`カラムを追加；`insertRunsSequentially`が
  これを永続化；`rowToWorkflowRun`がこれを読み戻す。
- **`src/report/aggregates.ts`:** `dateKeyFromId`（合成`run-<id>`キー）を
  `dateKeyFromStartedAt`に置き換え、`startedAt`の`YYYY-MM-DD`カレンダー
  日付部分をBR13のグルーピングキーとして導出する。同じ日付の同じ
  ワークフローの実行は、今や本当に一緒に平均化される。
- **`src/report/html-report.ts`（`buildChartData`）:** `dates`配列は
  今や以前の辞書式`.sort()`（2桁/3桁の実行由来ラベルを持つどのリポジトリに
  対してもX軸をかき乱していた）ではなく、`Date.parse`ベースの比較で
  時系列にソートされる。
- **追加されたテスト:** `tests/report/reporter.test.ts` — 2つの
  ワークフロー名と2つのカレンダー日付にまたがる4件の実行を用いた回帰
  テスト（`BR13: duration trend actually averages multiple runs sharing
  (date, workflowName)`）で、平均が単一の実行自身の値ではなく複数の
  実行にわたる真の平均であること、および異なる(date, workflowName)
  ペアが分離されたままであることをアサートする。
  `tests/store/workflow-run-repository.test.ts`と
  `tests/collector/collector.test.ts`にはそれぞれ、`startedAt`が
  ストレージを往復すること、およびcollectorによって（破棄されずに）
  捕捉されることをアサートするテストが追加された。
- **`business-rules.md`（BR13）/`domain-entities.md`:** 「改訂」の
  メモと新しい`startedAt`拡張の根拠を追記して更新。

### 指摘2（Reporterがストレージ障害を誤ラベル付けしていた問題） — 修正済み

- **`src/domain/types.ts`:** `ReportError = EmptyStoreError |
  UsageError | StorageError`を追加 — `CollectError`/`StorageError`の
  拡張（BR17）に倣った`Reporter.generateReports`のエラーユニオンへの
  型形状の追加。`domain-entities.md`と`business-rules.md`の新規ルール
  BR18として文書化。
- **`src/report/reporter.ts`:** `generateReports`の戻り値型が
  `Result<ReportOutcome, EmptyStoreError | UsageError>`から
  `Result<ReportOutcome, ReportError>`に変更；`queryRunsByRepo`の失敗は
  異なるメッセージの`EmptyStoreError`にラベル変更される代わりに、
  今や実際の`StorageError`をそのまま伝播する。
- **`src/cli/cli-runner.ts`:** `printReportOuterError`のパラメータ型を
  `ReportError`に更新；`StorageError`バリアントを`ExitCode.StorageError`
  （HTML/JSON書き込み失敗用のコードである`ExitCode.ReportError`とは
  別のもの）にマッピングするようになり、`printCollectError`が
  `CollectError`の`StorageError`バリアントに対してすでに使っているのと
  同じマッピングと一致する。
- **追加されたテスト:** `tests/report/reporter.test.ts` — `queryRunsByRepo`
  のストレージ障害が`EmptyStoreError`ではなく、実際の基底メッセージを
  伴う`result.error.kind === 'StorageError'`として表面化することを
  アサートする新規テスト。`tests/cli/cli-runner.test.ts` — `Reporter`の
  `StorageError`結果が`ExitCode.ReportError`ではなく
  `ExitCode.StorageError`で終了することをアサートする新規テスト。

### 修正後の検証

- `npx tsc --noEmit` — クリーン
- `npx biome check src tests` — クリーン（修正の必要なし）
- `npx vitest run` — 23/23成功（store 5件、collector 6件、report 6件、CLI 6件）
- `npx tsc -p tsconfig.json`（ビルド） — クリーン

## レビュー — イテレーション2（2026-07-26）

**レビュアー:** aidlc-architecture-reviewer-agent

**判定: READY**

（改訂メモの主張だけでなく）実際の現在のソースに照らして独立に再検証済み:
`npx tsc --noEmit`クリーン、`npx biome check src tests`クリーン
（「Checked 15 files ... No fixes applied」）、`npx vitest run` 23/23成功
（cli 6件 / report 6件 / store 5件 / collector 6件）、主張された内訳と
正確に一致。

### 指摘1（BR13所要時間トレンド） — 修正を確認

- `src/domain/types.ts:66`は`WorkflowRun`に`startedAt: string`を追加して
  おり、真の型形状のみの拡張である（メソッドシグネチャには一切触れて
  いない）。
- `src/collector/collector.ts:207-223`（`attachJobs`）は今や
  `durationMs`の算出後に破棄する代わりに`startedAt`を（`Date.parse` +
  `toISOString`で正規化して）永続化する。
- `src/store/workflow-run-repository.ts:212,223,243,260` — スキーマに
  `started_at VARCHAR NOT NULL`を追加；`insertRunsSequentially`がこれを
  書き込む；`rowToWorkflowRun`がこれを読み戻す。
- `src/report/aggregates.ts:31,58-60`（`dateKeyFromStartedAt`）は
  `startedAt`から実際の`YYYY-MM-DD`カレンダー日付グルーピングキーを
  導出し、古い実行ごとに一意な`dateKeyFromId`/`run-<id>`キーを完全に
  置き換えている（`src/`をgrepし、削除された合成キーヘルパーへの
  参照が残っていないことを確認）。`computeDurationTrend`のソート
  （`aggregates.ts:43-47`）は今や時系列（`Date.parse`）で、同日付
  グループに対しては`workflowName`によるタイブレークを行う。
- `src/report/html-report.ts:112-114`（`buildChartData`）は`dates`
  ラベル配列を`Date.parse`ベースの比較で時系列にソートしており、
  2桁/3桁のラベルをかき乱していた古い辞書式`.sort()`を置き換えている。
- `tests/report/reporter.test.ts:138-167` — 新規BR13回帰テストは
  2つのワークフロー名と2つのカレンダー日付にまたがる4件の実行を使い、
  真の平均化（`ciOn25?.meanDurationMs === 2000`、1000と3000の平均 —
  どちらか一方の実行の値ではない）と、日付およびワークフロー名による
  正しいグループ分離をアサートしている。これは表面的なテストではない:
  古い合成キー実装に対しては失敗するはずである。
  `tests/collector/collector.test.ts:86-87`と
  `tests/store/workflow-run-repository.test.ts:57`は`startedAt`に関する
  実際のラウンドトリップ/捕捉のアサーションを追加している。
- `domain-entities.md`の`startedAt`拡張と`business-rules.md`のBR13の
  「改訂」メモは、いずれも修正内容を正確に記述しており、
  `component-methods.md`の固定シグネチャ（型形状のみの追加、メソッド
  シグネチャの変更がないことを確認済み）と整合している。

### 指摘2（Reporterがストレージ障害を誤ラベル付けしていた問題） — 修正を確認

- `src/domain/types.ts:123`は`ReportError = EmptyStoreError |
  UsageError | StorageError`を追加しており、`src/report/reporter.ts:39-47`
  （`generateReports`）は今や`runsResult.error`（実際の`StorageError`）を
  そのまま伝播する — `reporter.ts`をgrepし、`EmptyStoreError`への
  ラベル変更のコードパスが残っていないことを確認；残っている唯一の
  `EmptyStoreError`の構築箇所（`reporter.ts:53-56`）は、真のBR7
  ゼロ行ケースであり、ストレージエラーチェックの後にゲートされている
  ため、2つのケースはもはや衝突し得ない。
- `src/cli/cli-runner.ts:183-198`（`printReportOuterError`）は今や
  `ReportError`を受け取り、`StorageError`を`ExitCode.StorageError`に
  マッピングしており、`ExitCode.ReportError`とは区別されている
  （`exit-code.ts`の固定された4コードセット: `Usage=1, ApiError=2,
  StorageError=3, ReportError=4`を確認 — `team.md`の「usage error,
  API error, storage error, report-generation error」という規約と
  一字一句一致しており、各コードは`CollectError`の同等のマッピングとの
  間でエンドツーエンドで区別可能なままである）。
- `tests/report/reporter.test.ts:169-183`は、実際の基底メッセージが
  `Reporter`を通じて生き残った状態での`result.error.kind ===
  'StorageError'`をアサートしており、`tests/cli/cli-runner.test.ts:84-94`
  は同じ障害が`CliRunner`を通じて`ExitCode.ReportError`ではなく
  `ExitCode.StorageError`で終了することをアサートしている。どちらも
  スモークテストではなく真の回帰テストである — 修正前のラベル変更
  コードに対しては失敗するはずである。
- `domain-entities.md`の`ReportError`セクションと`business-rules.md`の
  BR18は、いずれもこの拡張を文書化しており、`component-methods.md`の
  固定された`generateReports`シグネチャ（戻り値の型は変更なし；
  エラーユニオンの形状のみが拡大）と整合している。

### 新規問題スキャン（手順に基づく） — 新規の低指摘1件、ブロッキングではない

**（低）修正前のデータベースファイルに対するDuckDBスキーマの
マイグレーションパスがない。**
`workflow-run-repository.ts:250`は固定スキーマで`started_at VARCHAR
NOT NULL`を伴う`CREATE TABLE IF NOT EXISTS workflow_runs (...)`を
使用している。修正前のコードの実行から生成された`.duckdb`ファイルが
すでに存在する場合（`started_at`カラムなし）、`CREATE TABLE IF NOT
EXISTS`は既存のテーブルに対してno-opとなり、次の`saveRuns`呼び出しの
10カラム`INSERT`（`workflow-run-repository.ts:210-223`）は古い9カラムの
テーブルに対して失敗する — （`mapDuckDbError`のスキーマ/カラム分岐
経由で）`StorageError`として表面化するのであってクラッシュではないが、
自動アップグレードパスはなく、`README.md`や成果物にもこの旨の記載は
ない。`team.md`の「配布を考慮しない」/ローカル専用というスタンスと、
これが先行の出荷リリースのないグリーンフィールドプロジェクトである
ことを踏まえると、実際の被害範囲は、この修正前にローカルで`collect`
を実行し、古い`.duckdb`ファイルを削除せずに修正取り込み後に再実行する
開発者に限定される — 現実的だが狭い窓であり、結果として生じる失敗は
少なくとも明確に型付けされた`StorageError`であり、サイレントな
データ破損や未処理の例外ではない。この規模では準備完了をブロックする
ものではないが、README/ランブックに一行のメモ（「`startedAt`導入前の
ビルドからアップグレードする場合はローカルの`.duckdb`ファイルを削除
すること」）を追加するか、このプロジェクトが将来配布のために再検討
される場合には`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`のガードを
追加する価値がある。

他に新規の問題は見つからなかった。`startedAt`は常に`Collector`によって
`Date.parse` + `toISOString`経由でのみ生成され（通常のパスでは常に
有効な非空のISO文字列）、`rowToWorkflowRun`の`String(row.started_at)`
経由で読み戻される；`aggregates.ts`と`html-report.ts`の両方における
時系列ソートは、新しい`YYYY-MM-DD`形式を正しく扱う（BR13回帰テストの
複数日付アサーションで確認済み）。`ExitCode.StorageError`は列挙型でも
両方の呼び出し箇所（`printCollectError`/`printReportOuterError`）でも
`ExitCode.ReportError`と明確に区別可能である。

**判定: READY。** イテレーション1からの2件のブロッキング指摘は、
実際のソースにおいて（修正済みと文書化されているだけでなく）本当に
修正されており、修正前のコードに対しては失敗するはずの回帰テストに
裏付けられている。また設計文書の更新（`domain-entities.md`、
`business-rules.md`のBR13改訂+新規BR18）は、`component-methods.md`の
すべての固定シグネチャを維持しながら変更内容を正確に反映している。
