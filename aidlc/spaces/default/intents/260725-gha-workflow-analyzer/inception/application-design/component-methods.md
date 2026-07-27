# コンポーネントメソッド — GitHub Actions Workflow Run Analyzer CLI

> ソース: `components.md`、`application-design-questions.md`。参照:
> `inception/requirements-analysis/requirements.md`。エラーハンドリングは
> Q5 に従う（`neverthrow` の `Result<T, E>` — スローされた例外が
> コンポーネント境界を越えることはない。各メソッドのエラーユニオンは
> 以下で明示的に命名する）。

## CliRunner

```ts
run(argv: string[]): Promise<ExitCode>
```
- `commander` 経由で `argv` をパースする。パース失敗または `--repo`
  が欠けている場合、直ちに usage-error の `ExitCode` を返す（US5 AC4）
  — 以下の `collect()`/`report()` は一切呼び出さない。
- パースされたコマンドに基づき、次の2つの内部ハンドラのうち正確に
  1つへディスパッチする。`handleCollect` はこのメソッドが `ExitCode`
  へアンラップする `Result` を返し、`handleReport` はすでに直接
  `ExitCode` を返す（後述 — こちらは1つの `Result` をアンラップする
  のではなく、独立した2つの `Result` を検査する必要がある）。

```ts
private handleCollect(repo: RepoRef): Promise<Result<void, CollectError>>
```
- `Collector.collectRuns(repo, { onProgress })` を呼び出す。ここで
  `onProgress` は上書き型のターミナル進捗行を描画する。
- `Ok` の場合、`Collected N runs. Wrote to <dbPath>` を出力する
  （US1 の出力パス AC）。

```ts
private handleReport(repo: RepoRef): Promise<ExitCode>
```
- `Reporter.generateReports(repo)` を呼び出す。外側の `Result` が
  `Err(EmptyStoreError | UsageError)` の場合、対応する `ExitCode`
  に直接マッピングする（FR3.5 / usage-error）。
- `Ok(outcome)` の場合、`outcome.html` と `outcome.json` を独立して
  検査する: `Ok` であれば各フォーマットのパスを出力し、`Err` であれば
  そのフォーマットのエラーメッセージを出力する — どちらも常に検査され
  るため、一方のフォーマットの失敗が他方の結果をスキップさせることは
  ない（US4 AC2）。いずれかが `Err` の場合は report-generation の
  `ExitCode` を返し、それ以外は成功の `ExitCode` を返す。

## Collector

```ts
collectRuns(
  repo: RepoRef,
  opts: { onProgress: (progress: { page: number; runningCount: number }) => void }
): Promise<Result<CollectSummary, CollectError>>
```
- **入力:** `RepoRef`（`{ owner: string; repo: string }`、FR4.1）、
  `onProgress` コールバック（Q2 = B）。
- **出力:** `Ok(CollectSummary)`（`CollectSummary = { runCount:
  number; dbPath: string }`）、または `Err(CollectError)`
  （`CollectError = AuthError | RetryExhaustedError | UsageError`）。
- **動作:** まず `WorkflowRunRepository.findExistingRunIds(repo)` を
  呼び出し（Q4 = A）、その後 GitHub API をページネーションし、既に
  存在する実行 ID をスキップし、各ページ処理後に `onProgress` を
  呼び出し、429/一時的エラーには指数バックオフで最大3回リトライし
  （US2 AC1）、401/403/404 では即座に失敗する（リトライなし、
  US2 AC2）。最後に `WorkflowRunRepository.saveRuns(newRuns)` を
  呼び出す。
- **エラーハンドリング:** 認証失敗とリトライ枯渇は、スローされる
  ことなく型付きの `Err` バリアントとして返される。トークン自体が
  いかなる `CollectError` メッセージにも決して現れない（US6 AC2）。

## Reporter

```ts
generateReports(repo: RepoRef): Promise<Result<ReportOutcome, EmptyStoreError | UsageError>>
```
- **入力:** `RepoRef`。
- **出力:** ファイル書き込みが一切試行される前に中断する2つのケース
  （空のストア、FR3.5、不正な引数）でのみ `Err(EmptyStoreError |
  UsageError)` を返す。それ以外は `Ok(ReportOutcome)` を返す:
  ```ts
  type ReportOutcome = {
    html: Result<{ path: string }, HtmlWriteError>
    json: Result<{ path: string }, JsonWriteError>
  }
  ```
  単一の `Result<T, E>` では「HTML は失敗、JSON は成功」という状態を
  表現できない — これは部分的な結果であり、二値の成功/失敗ではない
  ため、`ReportOutcome` は両方を1つのトップレベルエラーに畳み込む
  代わりに、出力フォーマットごとに独立した `Result` を1つずつ持つ。
  `CliRunner` は `outcome.html` と `outcome.json` を別々に検査する:
  `Ok` であれば各フォーマットのパスを出力し、`Err` であればそのフォー
  マットのエラーメッセージを出力し、2つのうち少なくとも一方が `Err`
  である場合にのみ report-generation の `ExitCode` にマッピングする
  （US4 AC2 の「他方のフォーマットの生成が黙って省略されない」という
  要件は構造的に満たされている — 2つの `Result` は常に埋められ、
  常に検査され、決して短絡されることはない）。
- **動作:** `WorkflowRunRepository.queryRunsByRepo(repo)` を呼び出す。
  空であれば、ファイルの書き込みを一切試行せずに `Err
  (EmptyStoreError)` を返す（FR3.5）。それ以外は FR3.1 の集計値
  （所要時間トレンド、成功/失敗/キャンセル率、再実行頻度、トリガー
  種別の内訳）を計算し、HTML 書き込みと JSON 書き込みを独立して試行
  し、いずれかの試行が失敗しても `ReportOutcome` の両方のフィールド
  を埋める（FR3.3、US4 AC2）。
- **エラーハンドリング:** このメソッド内では GitHub API 呼び出しは
  一切行われない（FR2.3）。

## WorkflowRunRepository

```ts
findExistingRunIds(repo: RepoRef): Promise<Result<Set<number>, StorageError>>
```
- `repo` について既に保存済みの実行 ID の集合を返す — 初回収集時は
  空集合となる（US1 AC4）。この場合もエラーにはならない。

```ts
saveRuns(runs: WorkflowRun[]): Promise<Result<void, StorageError>>
```
- 新しい実行（およびネストされたジョブ/ステップのタイミング）を
  単一のトランザクションで永続化する（`team-practices.md` の DuckDB
  書き込みガイダンスに従う）。既に存在する実行がここに渡されることは
  ない — `Collector` が本メソッドを呼び出す前にそれらを除外している
  ため（Q4）、本メソッドは独自の upsert/コンフリクト処理ロジックを
  必要としない。

```ts
queryRunsByRepo(repo: RepoRef): Promise<Result<WorkflowRun[], StorageError>>
```
- `repo` について保存済みの全実行を、最新のものから順に返す。
  `Reporter` が集計するために使用する。空配列は有効な（エラーでは
  ない）結果である — 空の結果が「まず collect を実行してください」を
  意味するかどうかは、本メソッドではなく `Reporter` が判断する。

### 型（共有、上記で参照）

```ts
type RepoRef = { owner: string; repo: string }
type WorkflowRun = {
  id: number
  trigger: 'push' | 'pull_request' | 'schedule' | 'other'
  conclusion: 'success' | 'failure' | 'cancelled'
  durationMs: number
  reRunCount: number
  jobs: JobTiming[]
}
type JobTiming = { name: string; durationMs: number; steps: StepTiming[] }
type StepTiming = { name: string; durationMs: number }
```
