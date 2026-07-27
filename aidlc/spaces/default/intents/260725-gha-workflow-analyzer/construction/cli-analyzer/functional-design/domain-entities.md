# ドメインエンティティ — Unit: cli-analyzer

> ソース: `functional-design-questions.md`（7つの質問、回答・確認済み）。
> `application-design/component-methods.md`の`WorkflowRun`/`JobTiming`/
> `StepTiming`型（ここではQ1に基づき拡張）、`requirements.md`、
> `inception/units-generation/unit-of-work.md`（このUnitの内部ビルド順序
> — `WorkflowRunRepository`が`Collector`/`Reporter`より前、それが
> `CliRunner`より前 — を固定しており、これらのエンティティはそれを
> 満たすように設計されている: `WorkflowRun`は`WorkflowRunRepository`に
> よって所有され、他の2つからは読み取り専用で利用される）を利用する。

## WorkflowRun（拡張）

```ts
type WorkflowRun = {
  id: number
  workflowName: string        // NEW — Q1に基づき追加、application-designの型にはなし
  trigger: 'push' | 'pull_request' | 'schedule' | 'other'
  conclusion: 'success' | 'failure' | 'cancelled'
  durationMs: number
  reRunCount: number
  jobs: JobTiming[]
  startedAt: string           // NEW — レビュアー指摘1に基づき追加、ISO-8601タイムスタンプ
}
```

**拡張の根拠（Q1）:** `application-design/component-methods.md`は
`WorkflowRun`をワークフロー名フィールドなしで固定していた。Application
DesignのReporterの契約はリポジトリレベルの集計のみを要求していたためで
ある。Q1のワークフロー名ごとの所要時間トレンドには、どのワークフロー
ファイルがそのrunを生成したかによってrunを区別することが必要である。
`workflowName`は`Collector`によってGitHub Actions APIのレスポンスから
直接収集される（すべてのrunのペイロードにはすでにワークフロー名が
含まれている） — 新しいAPI呼び出しはなく、新しい収集メカニズムもない、
単に`WorkflowRunRepository`によって永続化され`queryRunsByRepo`によって
返される1つの追加フィールドである。これは`component-methods.md`の
いかなるメソッドシグネチャも変更しない — `WorkflowRun`型の形状のみが
変わる。

**拡張の根拠（`startedAt`、レビュアー指摘1）:** BR13は
`computeDurationTrend`が`(date, workflowName)`ペアでグルーピングする
ことを要求しているが、元の`WorkflowRun`の形状にはタイムスタンプが
含まれていなかった — `Collector`はすでに`run_started_at`/`updated_at`
をパースして`durationMs`を計算していたが、パース済みの値を破棄して
いた。`startedAt`（ISO-8601文字列、run開始の瞬間）は
`WorkflowRunRepository`によって永続化され（新しい`started_at VARCHAR
NOT NULL`スキーマカラム）、`queryRunsByRepo`によって返される。これは
`workflowName`（Q1）や`StorageError`（BR17）と同じ型形状拡張の前例に
倣ったものであり — `component-methods.md`のいかなるメソッドシグネチャ
も変更しない。`computeDurationTrend`は今や`date`グルーピングキーを
`startedAt`のカレンダー日付部分（`YYYY-MM-DD`）から導出するため、同じ
ワークフローの同じ日のrunは、以前の`run-<id>`合成キーの下でグループ
ごとに1件のrunに退化するのではなく、本当に一緒に平均化される。

**識別子:** `id`（GitHubのrun ID）がこのエンティティの識別子である —
GitHub全体でグローバルに一意（Q7）であるため、`findExistingRunIds`/
`saveRuns`は複合キーを必要としない。

**ライフサイクル（Q6）:** 終端分類のみ。このツールはrunが終了する前に
それを観測することは決してない — `conclusion`は収集時点で固定され、
このツールによって再評価されたり遷移されたりすることはない。
`queued`/`in_progress`状態をモデル化する必要はない。（`requirements.md`
のOQ1 — 後の再実行が既に保存済みのrunの`conclusion`を更新すべきか —
は未解決のままである；このエンティティのライフサイクルモデルはこれを
解決しない。OQ1が「はい」と回答された場合、再収集は遷移ではなく完全な
置換操作となるためである。）

**不変条件:**
- すべてのrunおよびすべてのネストされた`JobTiming`/`StepTiming`に
  ついて`durationMs >= 0`。
- `reRunCount >= 0`；`0`はrunの最初の実行が再実行なしに成功または
  失敗したことを意味する。
- `jobs`は空配列でありうる（どのジョブも開始する前に失敗したrun）
  — 集計がこれをどう扱うかは`business-rules.md`に記載。

## JobTiming / StepTiming（application-designから変更なし）

```ts
type JobTiming = { name: string; durationMs: number; steps: StepTiming[] }
type StepTiming = { name: string; durationMs: number }
```

`durationMs >= 0`以外に新たな不変条件はない。これらは独立した識別子や
ライフサイクルを持たない純粋なネストされた値オブジェクトである —
`WorkflowRun`の子としてのみ存在する。

## RepoRef（application-designから変更なし）

```ts
type RepoRef = { owner: string; repo: string }
```

Q7に基づくDuckDBストアのスコープの識別子 — `(owner, repo)`ペアごとに
1つの論理データセットであるが、run単位の重複排除には`id`単独
（複合キーではなく）で十分である。

## CollectError（拡張）

```ts
type CollectError = AuthError | RetryExhaustedError | UsageError | StorageError
```

**拡張の根拠（レビュアー指摘1）:** `component-methods.md`は
`Collector.collectRuns`のエラーユニオンを正確に`AuthError |
RetryExhaustedError | UsageError`（ストレージのバリアントなし）に
固定しているが、`collectRuns`は内部で`WorkflowRunRepository.
findExistingRunIds`と`saveRuns`を呼び出しており、両方とも
`Result<_, StorageError>`を返す（`component-methods.md`の103、109行）。
Functional Designはこれを固定契約における現実のギャップとして表面化し、
`workflowName`拡張（Q1）が扱われたのと同じ方法でこれを閉じる:
`StorageError`を4番目の`CollectError`メンバーとして追加することは
型形状の追加であり、`collectRuns`のシグネチャ（依然として
`Promise<Result<CollectSummary, CollectError>>`）や他のいかなる
コンポーネントの契約の変更でもない。`Collector`はどちらのリポジトリ
呼び出しからの`StorageError`も`CollectError`の`StorageError`
バリアントとしてそのまま伝播する — `AuthError`/`RetryExhaustedError`
への変換/再マッピングは一切試みられない。ストレージ障害はAPI認証
条件でもリトライ枯渇条件でもなく、それらを混同すると`CliRunner`の
終了コードマッピングを誤らせるためである。修正済みのフローについては
`business-rules.md`のBR17と`business-logic-model.md`のワークフロー1を
参照。

## ReportError（新規 — `Reporter.generateReports`のエラーユニオンを拡張）

```ts
type ReportError = EmptyStoreError | UsageError | StorageError
```

**拡張の根拠（レビュアー指摘2）:** `component-methods.md`は
`Reporter.generateReports`のエラーユニオンを正確に`EmptyStoreError |
UsageError`（ストレージのバリアントなし）に固定しているが、
`generateReports`は内部で`WorkflowRunRepository.queryRunsByRepo`を
呼び出しており、これは`Result<_, StorageError>`を返す。元の実装は
真の`queryRunsByRepo`ストレージ障害を、異なるメッセージを伴う
`EmptyStoreError`にラベル変更していた — 実際のゼロ行ケース（BR7）に
使われるのと同じ`kind`だが、意味は異なる。Functional Designは
`CollectError`のギャップが閉じられたのと同じ方法（BR17）でこれを
閉じる: `StorageError`を3番目の`ReportError`メンバーとして追加する
ことは型形状の追加であり、`generateReports`のシグネチャ（依然として
`Promise<Result<ReportOutcome, ReportError>>`）の変更ではない。
`Reporter`は今や`queryRunsByRepo`からの`StorageError`をそのまま
伝播する — ラベル変更なし — そして`CliRunner.printReportOuterError`
はこれを`ExitCode.StorageError`にマッピングし、HTML/JSON書き込み
失敗に使われる`ReportError`の終了コードとは区別する。

## 集計エンティティ（新規 — 計算されるものであり永続化はされない）

これらは`Reporter.generateReports`の実行中にのみメモリ上に存在し、
DuckDBに書き込まれることはない — これらは`WorkflowRun[]`に対する
ビューであって、独立したライフサイクルを持つ追加のドメインエンティティ
ではない:

```ts
type DailyDurationPoint = { date: string; workflowName: string; meanDurationMs: number }
type ConclusionBreakdown = { successPct: number; failurePct: number; cancelledPct: number }
type ReRunFrequency = { reRunRatePct: number }  // Q3=Aのみ: reRunCount > 0のrunの割合
type TriggerBreakdown = { push: number; pull_request: number; schedule: number; other: number }
```

それぞれの正確な計算方法は`business-logic-model.md`を参照。
