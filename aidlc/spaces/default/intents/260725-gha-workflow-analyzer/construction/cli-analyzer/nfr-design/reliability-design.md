# 信頼性設計 — Unit: cli-analyzer

> ソース: `nfr-design-questions.md` Q1 (= A)。
> `nfr-requirements/reliability-requirements.md`、
> `functional-design/business-rules.md` (BR2, BR5, BR17) を参照。

## リトライポリシーの実装 (Q1 = A)

`reliability-requirements.md`はリトライ定数（基準500ms、倍率2倍、
上限8秒 — 現在の3回リトライという回数では効いていない、Cap noteを参照
— 合計4回試行）を確定した。この設計はそれらを、サーキットブレーカーではなく、
`Collector`内部の小さな同期ヘルパーとして実現する:

```ts
async function withRetry<T>(
  fn: () => Promise<T>,
  opts: { baseDelayMs: number; multiplier: number; capMs: number; maxRetries: number }
): Promise<T> {
  let attempt = 0
  while (true) {
    try {
      return await fn()
    } catch (err) {
      if (!isRetryable(err) || attempt >= opts.maxRetries) throw err
      const delay = Math.min(opts.baseDelayMs * opts.multiplier ** attempt, opts.capMs)
      await sleep(delay)
      attempt++
    }
  }
}
```

`Collector.collectRuns`内の各ページ取得呼び出しごとに、
`withRetry(() => octokit.request(...), { baseDelayMs: 500,
multiplier: 2, capMs: 8000, maxRetries: 3 })`として呼び出される。
`isRetryable(err)`は429/一時的なネットワークエラーをリトライ可能、
401/403/404をリトライ不可と分類する（BR2） — リトライ不可のパスは
最初の試行で即座にスローし、BR2の「フェイルファスト、リトライなし」
というルールと一致する。

**サーキットブレーカーは使わない（Q1 選択肢Bは不採用）:** サーキット
ブレーカーのopen/half-open/closed状態遷移は、多数の並行呼び出し元にまたがって
不調な*共有*依存先を繰り返し呼び出すことからシステムを保護するために存在する。
このツールは呼び出し元がただ一つ（単一のCLI起動）で、単一のAPIに対して
逐次呼び出しを行うだけであり、APIを保護すべき呼び出し元の集団は存在せず、
成功するか終了するかのいずれかである単一の短命なプロセス実行内で、
呼び出しをまたいで失敗率の状態を追跡する利点もない。

## ヘルスチェック

該当しない — ヘルスチェック対象となる長時間実行プロセスが存在しない
（`services.md`のLifecycle: 起動し、1コマンドを実行し、終了する）。

## フェイルオーバー / レプリケーション

該当しない — 単一のローカルDuckDBファイルのみで、分散ストレージも
フェイルオーバー先のレプリカも存在しない。`requirements.md`の
対象外セクションはすでにマルチリポジトリ/共有データベースのシナリオを
除外している。

## ストレージ障害の取り扱い（BR17の設計上の実現）

`WorkflowRunRepository.findExistingRunIds`/`saveRuns`の失敗は
`Result<_, StorageError>`として伝播し（`component-methods.md`に基づき、
変更なし）、`Collector`によって`CollectError`の`StorageError`バリアントとして
表面化する（BR17、`domain-entities.md`の拡張） — ストレージ障害に対する
リトライは行わない（リトライの対象範囲はAPI呼び出しのみ、BR2に基づく）。
`CliRunner`はこれをストレージエラーの終了コードに直接マッピングし
（`project.md`のエラーマッピング規約）、障害カテゴリを名指ししたメッセージを
出しつつ（例: 「データベースファイルがロックされているかアクセスできません」）、
`security-design.md`の固定メッセージテンプレートパターンと整合するよう、
DuckDBの内部エラー内容をそのまま漏らすことはしない。

## バックアップ戦略

この範囲では該当しない — ローカルDuckDBファイルの自動バックアップは
設計しない。このファイルはユーザー所有であり、ユーザー自身のバックアップ/
バージョン管理の裁量に委ねられる。データ耐久性のSLAを持つサービスではなく、
ローカルの開発者向けツールであることと整合している。

## レビュー

**レビュアー:** aidlc-architecture-reviewer-agent

**判定: READY**

`reliability-requirements.md`が確定したリトライ定数（基準500ms、倍率2倍、
上限8秒、3回リトライ = 合計4回試行）に対して、`withRetry`ループ
（15〜30行目）を敵対的に再導出した:

- **試行回数を手作業で追跡し、オフバイワンは見つからなかった。**
  `maxRetries: 3`、`attempt`は0始まりとして: 1回目の呼び出し（`attempt=0`）が
  失敗 → `0 >= 3`はfalse → 遅延を計算し、`attempt`は1になる。2回目の呼び出し
  （`attempt=1`）が失敗 → `1 >= 3`はfalse → `attempt`は2になる。3回目の呼び出し
  （`attempt=2`）が失敗 → `2 >= 3`はfalse → `attempt`は3になる。4回目の呼び出し
  （`attempt=3`）が失敗 → `3 >= 3`はtrue → 再スローする。これは正確に4回の
  `fn()`呼び出し（初回1回 + リトライ3回）と正確に3回の遅延であり、
  `reliability-requirements.md`が確定した回数と正確に一致する — ガード条件は
  どちらの方向にもオフバイワンになっていない。
- **遅延シーケンスを検証した。** `Math.min(baseDelayMs * multiplier **
  attempt, capMs)`を3回のリトライ時点（`attempt`はそれぞれ0, 1, 2 — 遅延が
  計算された後にのみ`attempt`がインクリメントされるため）で評価すると、
  500×2⁰=500ms、500×2¹=1000ms、500×2²=2000msとなり — これは
  `reliability-requirements.md`が指定する500ms/1秒/2秒のシーケンスと一致し、
  この3つはいずれも同文書の「Cap note」が述べる通り8秒の上限を下回っている。
- **リトライ不可のパス。** `!isRetryable(err)`は試行回数チェックより前に
  `||`を短絡評価するため、最初の呼び出しでの401/403/404は遅延ゼロで
  即座にスローされる — これはBR2の「フェイルファスト、リトライなし」と
  コードサンプル直上の説明文に一致する。

`StorageError`に関する主張を相互参照した: `domain-entities.md`の
`CollectError`共用体（`AuthError | RetryExhaustedError | UsageError |
StorageError`）は確かに`StorageError`を4番目のバリアントとして定義しており、
この文書の「ストレージ障害の取り扱い」セクション、`security-design.md`
（22行目）、`logical-components.md`のコンポーネント表はいずれも一貫して
それを引用している — 参照切れはない。

内部整合性チェック: `logical-components.md`の「単一障害ドメイン」という
立場（Q3 = A — プロセス全体が一つのブラスト半径であり、コンポーネント単位の
分離はない）は、この文書におけるストレージ障害の扱い（`CollectError`の
`StorageError`バリアントを介して`CliRunner`に伝播し、ストレージエラーの
終了コードにマッピングされる）とAPI障害の扱い（`withRetry`が枯渇するか
即座に失敗した後に`AuthError`/`RetryExhaustedError`を介して伝播する）の
両方と整合している — どちらの障害クラスも同じ単一プロセスを、同じ
`CliRunner`境界を通じて終了させ、いずれの文書でもコンポーネントローカルな
復旧は一切試みられていない。

**判定をNOT-READYとするほどではない、非ブロッキングの所見が2点:**

1. `performance-design.md`は、DuckDBの組み込みエンジン選択の帰属先を
   「`tech-stack-decisions.md`の（application-designの）レイヤー」と
   しているが — このUnitのレコードツリー内の`tech-stack-decisions.md`
   自体は`nfr-requirements`ステージの成果物であり（冒頭に
   「Source: `nfr-requirements-questions.md` Q7」とある）、そこで再掲されている
   DuckDBの選択自体は`application-design`の成果物ではなく
   `practices-discovery`/`team.md`にさらに遡る。この括弧書きは、どの
   ステージ/レイヤーが実際にこの決定を確定したかを誤ってラベル付けしている。
   トレーサビリティ上の些細な指摘に過ぎず、実質的な主張（新規パフォーマンス
   設計は不要）には影響しない。
2. `nfr-design-questions.md`のQ1で提示されたヘルパーのシグネチャ案は
   リトライ回数のオプションを`maxAttempts`と名付けているが、この文書の
   コードサンプルとその呼び出し箇所では代わりに`maxRetries`を使用している。
   承認済みの質問文と実際に実装された内容との間の見た目上の命名の揺れであり —
   意味論（3回リトライ、合計4回試行）はどちらの名前でも同一なので、
   動作には影響しないが、開発者がQ&Aと設計を突き合わせた際に、
   どちらの名前が正式なものかと合理的に疑問を持つ可能性はある。

承認された3つの回答（Q1/Q2/Q3すべて = A）を超えるスコープの逸脱は
5つの成果物のいずれにも見当たらなかった: サーキットブレーカーも、
出力スクラバーも、コンポーネント単位の障害分離も導入されておらず、
いずれの質問でも不採用となった選択肢Bと整合している。
