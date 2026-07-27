# ビジネスロジックモデル — Unit: cli-analyzer

> ソース: `functional-design-questions.md`。`domain-entities.md`、
> `business-rules.md`、`application-design/{component-methods,components}.md`、
> `inception/units-generation/unit-of-work.md`を利用する（以下の両ワークフローは
> その固定された内部ビルド順序に従う — `WorkflowRunRepository`呼び出しは
> 各ワークフローが最初に依存するものである）。

## ワークフロー1: 収集（`collect`コマンド）

```
CliRunner.run(argv)
  → argvをパース（commander）；--repoを検証（BR15）
    ├─ 無効 → ExitCode.Usage、STOP
    └─ 有効 → handleCollect(repo)
         → Collector.collectRuns(repo, { onProgress })
             1. WorkflowRunRepository.findExistingRunIds(repo)  → existingIds: Set<number>
                 エラー? → Err(StorageError)を返しSTOP（BR17 — いかなる
                        ページも取得する前に中断；重複排除の状態は一切
                        構築されない）
             2. ループ: 次のGitHub APIページを取得
                 a. ページ内の各runについて:
                      run.id ∈ existingIds なら → スキップ（BR1）
                      そうでなければ → newRuns[]に追加、workflowNameを
                      抽出（domain-entities.md）
                 b. onProgress({ page, runningCount: newRuns.length })
                 c. 429/一時的エラー時 → リトライ（最大3回、指数
                    バックオフ、BR2）
                 d. 401/403/404時 → Err(AuthError)を返しSTOP（BR2、
                    リトライなし）
                 e. GitHubがそれ以上のページがないと報告するまで継続
                    （BR3）
             3. WorkflowRunRepository.saveRuns(newRuns)  — 単一トランザ
                クション（BR5）
                 エラー? → Err(StorageError)を返しSTOP（BR17 — 取得済み
                        ページの`newRuns`は破棄され、部分的に永続化
                        されることは決してない。BR5のトランザクション
                        保証に従う）
             4. Ok({ runCount: newRuns.length, dbPath })を返す
         → Ok時: "Collected N runs. Wrote to <dbPath>"を表示
         → Err時: CollectErrorバリアントをExitCodeにマッピング（BR2/
           BR15のusageケースはこの時点より前に先取り済み；ここでは
           Auth / RetryExhausted / Storageのエラーコードとなる —
           domain-entities.mdの拡張によるCollectErrorの4つのバリアント、
           BR17）
```

**判断ポイント:**
- リトライ可能かフェイルファストかの分類（BR2）は、ページフェッチ
  ループ内で部分ページを永続化することなく収集を早期に中断できる
  唯一の分岐である（BR5により、この中断が半端に書き込まれたページを
  決して残さないことが保証される）。
- `existingIds`集合は最初のページフェッチの前に一度だけ計算され —
  ページごとに再クエリされることはない — これは他のいかなるプロセスも
  このリポジトリのデータに並行して書き込まないためである（単一ユーザー、
  単一呼び出しのライフサイクル、`services.md`に準拠）。

## ワークフロー2: レポーティング（`report`コマンド）

```
CliRunner.run(argv)
  → argvをパース；--repoを検証（BR15）
    ├─ 無効 → ExitCode.Usage、STOP
    └─ 有効 → handleReport(repo)
         → Reporter.generateReports(repo)
             1. WorkflowRunRepository.queryRunsByRepo(repo) → runs: WorkflowRun[]
             2. runs.length === 0 なら → Err(EmptyStoreError)を返す
                （BR7）、STOP
                （もう一方の固定バリアントであるUsageErrorは、
                handleReportが呼び出される前にCliRunner自身の引数検証
                （BR15）によって先取りされる — generateReports自体が
                UsageErrorを発生させることは決してない）
             3. 集計を計算する（4つすべて、互いに独立）:
                 a. DailyDurationPoint[] — (date, workflowName)で
                    グルーピングされたrunsのグループごとの
                    mean(durationMs)（BR13、Q1=D）
                 b. ConclusionBreakdown — success/failure/cancelledを
                    カウントし、それぞれをruns.lengthで除算；BR8の
                    0%はN/Aにしないというルールがバケットごとに適用
                    される（BR10、Q2=A）
                 c. ReRunFrequency — count(reRunCount > 0) / runs.length
                    （BR11、Q3=A — 定義は1つのみ）
                 d. TriggerBreakdown — 固定のトリガーバケットごとに
                    runsをカウントし、マッチしない値は`other`に折り
                    込まれる（BR12、Q4=A）
             4. 独立して試行する:
                 a. writeHtmlReport(aggregates) → Result<{path}, HtmlWriteError>
                 b. writeJsonReport(runs, aggregates) → Result<{path}, JsonWriteError>
             5. Ok({ html: <4aの結果>, json: <4bの結果> })を返す
         → CliRunnerはoutcome.htmlとoutcome.jsonを独立して検査する
           （BR9）:
             - それぞれのパスまたはエラーメッセージを表示
             - どちらかがErrならExitCode = ReportError、そうでなければ
               Success（BR16）
```

**判断ポイント:**
- ステップ2の空ストアチェックはステップ3の集計計算より前に行われる
  — いかなる集計もゼロ行に対して計算されることはない（BR7はBR8の
  ゼロバケットケースを完全に先取りする；BR8は空でないレポート内でのみ
  適用される）。
- ステップ3a〜3dは同じ`runs`配列に対する独立した純粋計算である —
  それらの間に順序の依存関係はなく、あるひとつの集計計算のバグが
  別の集計を壊すことはない（それぞれが`WorkflowRun[]`を読み取り専用
  として読む）。
- ステップ4の2つの書き込みは独立したI/O操作であり、一方の結果に
  基づいて他方がスキップされることはない（BR9）。

## エッジケース（明示的にモデル化）

| ケース | 処理 |
|------|------|
| あるリポジトリに対する初めての`collect`（空の`existingIds`） | 取得したすべてのrunが新規；スキップされるrunなし（domain-entities.mdのWorkflowRunの不変条件は1行目から成立） |
| GitHub上に新しいものが何もない状態での`collect`再実行 | `newRuns`は結局空になる；`saveRuns([])`はno-opトランザクション；`runCount: 0`が表示される — エラーではない |
| ジョブがゼロのrun（どのジョブも開始する前に失敗） | `jobs: []`は有効（domain-entities.md）；所要時間の集計はジョブレベルではなくrunレベルの`durationMs`を使うため、これはBR13を壊さない |
| すべてのrunが`cancelled`で、`success`/`failure`が1件もない | BR7は発火しない（行は存在する）；BR8は`successPct: 0%`、`failurePct: 0%`、`cancelledPct: 100%`をレンダリング — 分母は`runs.length > 0`なのでゼロ除算なし |
| 区別される`workflowName`が1つしかないリポジトリ | `DailyDurationPoint[]`はちょうど1つの系列を持つ — BR13のワークフローごとのグルーピングは特殊ケースではなく単一系列のチャートに優雅に退化する |
| GitHubがイベントタイプが`push`/`pull_request`/`schedule`のいずれでもないrunを返す場合（例: `workflow_dispatch`） | BR12/Q4=Aに従い`other`として分類 — クラッシュなし、新しいバケットの創出もなし |

## 改訂メモ（イテレーション1のNOT-READYへの対応）

`aidlc-architecture-reviewer-agent`のイテレーション1判定に基づき、
以下の修正を適用した:

1. `CollectError`を`StorageError`バリアントで拡張し
   （`domain-entities.md`）、`collect`中の`findExistingRunIds`/`saveRuns`
   失敗をカバーするBR17（`business-rules.md`）を追加し、ワークフロー1の
   上記図の両方の`Err`分岐を明示的にモデル化し、誤った「Storage error
   codes」という表現を置き換えた（そのような固定バリアントは存在しない
   — 拡張により`CollectError`は今やAuth/RetryExhausted/Usage/Storageの
   4つのバリアントである）。
2. このファイルと`business-rules.md`のヘッダーブロック、および
   `domain-entities.md`のヘッダーに、`unit-of-work.md`（内部ビルド順序）
   と`unit-of-work-story-map.md`（USの実装順序）への明示的な参照を追加し、
   さらに`Reporter`の先取りされる`UsageError`バリアントに関する
   ワークフロー2の一文のメモを追加した（非ブロッキングの所見）。

## レビュー

**レビュアー:** aidlc-architecture-reviewer-agent

**判定: READY**

イテレーション1は2件の指摘によりNOT-READYとなった: (1) ワークフロー1の
図が存在しない「Storage」`CollectError`バリアントを主張しており、
`findExistingRunIds`/`saveRuns`の`Err`分岐（`component-methods.md`の
103/109行にある`Result<_, StorageError>`）を一切モデル化していなかった；
(2) `unit-of-work.md`も`unit-of-work-story-map.md`も、このステージの
consumed入力として宣言されているにもかかわらず、どこにも参照されて
いなかった。

両方の修正について、改訂メモの記載だけでなく、3つの成果物すべての
実際の現在のテキストと引用された上流ソースに照らして再検証した:

1. **`CollectError`の拡張 — 解決済み、新たな矛盾は見つからず。**
   `domain-entities.md`の「CollectError (extended)」セクションは
   `component-methods.md`の固定ユニオン（`AuthError |
   RetryExhaustedError | UsageError`、引用行で確認済み）を正しく引用し、
   `collectRuns`のシグネチャ（`Promise<Result<CollectSummary,
   CollectError>>`は変更なし）に手を加えることなく`StorageError`を
   4番目のメンバーとして追加している — 純粋な型形状の拡大であり、
   `workflowName`拡張（Q1）がすでに扱われた方法と一致する。
   BR17（`business-rules.md`）は両方の失敗ポイントを明示的に記述して
   おり、BR2（ストレージ障害は決してリトライされない — BR2の
   リトライ範囲はAPI呼び出しのみ）とBR5（`saveRuns`の失敗はメモリ内
   ページを破棄するのであって部分的に永続化するのではない、これは
   BR5のトランザクション保証が要求する通り）と内部的に整合している。
   ワークフロー1の図は今や`findExistingRunIds`と`saveRuns`の両方の後に
   明示的な`エラー? → Err(StorageError)を返しSTOP`分岐を示しており、
   それぞれに対応するBR17の根拠（重複排除の状態が構築されていない対
   取得済みページが破棄される）が注釈されており、末尾の文章は古い
   「Storage error codes」という表現の代わりに`CollectError`の4つの
   バリアントを正しく列挙している。エンドツーエンドで追跡済み:
   パース → ディスパッチ → 両方の新規`Err`分岐 → 終了コードマッピング
   — ハッピーパスにもどちらの新規エラーパスにもギャップは残っていない。
2. **`unit-of-work.md`/`unit-of-work-story-map.md`への参照の欠如 —
   単なる引用ではなく実質的な内容で解決済み。**
   `business-logic-model.md`と`domain-entities.md`のヘッダーは今や
   内部ビルド順序（`WorkflowRunRepository` → `Collector`/`Reporter` →
   `CliRunner`）を記載している — これは`unit-of-work.md`の
   「Implementation notes and constraints」セクションと照合され、
   `WorkflowRun`が`WorkflowRunRepository`によって所有され他所では
   読み取り専用であることを含めて完全に一致している。
   `business-rules.md`のヘッダーはUSの実装順序（US5 → US1 → US2、
   そしてUS3 → US4、US6はUS1に対する横断的な制約）を記載している —
   `unit-of-work-story-map.md`の「Story implementation order」セクション
   と照合され、その文書自体が指摘しているUS3依存の食い違いの解決を
   含めて完全に一致している。両ファイルとも今や開発者が実際に使う
   であろう内容（順序の制約）で参照されており、元のギャップは解消
   されている。

**新規問題スキャン（修正後）:** 新たな不整合は見つからなかった。
`StorageError`の追加は`Reporter`の別個の`EmptyStoreError | UsageError`
ユニオン（別メソッドのエラー型、変更なし）と衝突しない。`Reporter`の
先取りされる`UsageError`バリアントに関するワークフロー2の非ブロッキング
メモは`component-methods.md`の固定`generateReports`シグネチャに照らして
正確である。`services.md`の通信契約表は依然として`Reporter`について
修正前の`ReportSummary`/`ReportError`形状を示している（`components.md`
自体のイテレーション2の修正により置き換え済み）が、その陳腐化は
すでに`READY`となっているinception成果物内にあり、このステージの
`consumes:`集合の外にあるため、このステージの成果物が誤って主張して
いるものではない — ここではブロッカーではない。`domain-entities.md`、
`business-rules.md`、または`business-logic-model.md`の未編集セクション
（エッジケース表、判断ポイント、集計型はすべて相互に整合したまま）で
他に回帰は見つからなかった。

NFR Requirementsの前にフォローアップは不要。
