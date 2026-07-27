# アーキテクチャ決定記録 — GitHub Actions Workflow Run Analyzer CLI

> ソース: `application-design-questions.md`、`components.md`。参照:
> `inception/requirements-analysis/requirements.md`、
> `inception/practices-discovery/team-practices.md`。フォーマットは
> `.claude/knowledge/aidlc-architect-agent/adr-template.md` に従う。

## ADR-001: モジュラーモノリスアーキテクチャ、内部サービス境界なし

### Status
Accepted

### Date
2026-07-25

### Context
`team-practices.md` はレイヤーをミラーしたソース構造（Collection /
Storage / Reporting / CLI）を確定しているが、それらのレイヤーが1つの
プロセスとして動くのか複数として動くのかは確定していない。これは
単一の開発者向け CLI ツールであり、独立したスケーリングや独立した
デプロイの要件はない（NFR1: 小規模、C2: 手動起動のみ、NFR5: ローカル
専用、サーバなし）。

### Decision
単一のデプロイ可能なパッケージ。4つのコンポーネントすべてが1つの
プロセス内で動作し、直接的なインプロセス関数呼び出しで通信する。

### Consequences
**Positive:** 可能な限りシンプルなデプロイ（単一の npm インストール
CLI バイナリ）。自明なデバッグ（1つのスタック、分散トレーシング不要）。
レイヤー境界をまたぐリファクタリングも低コストのままである。
**Negative:** どのコンポーネントも独立してスケール/デプロイできない
— しかしこれはこのプロジェクトの規模では無関係である（NFR1）。
**Neutral:** レイヤー境界は TypeScript のインポート規律によってのみ
強制され、ランタイム境界ではない — チームの規律（あるいは将来の
lint ルール）がこれらの崩壊を防ぐために必要となる。

### Alternatives Considered
- **マイクロサービス:** 却下 — チームの自律性や独立したスケーリング
  の動機は存在せず、単一のローカル CLI ツールにとって何の利益もなく
  分散システムの複雑さ（ネットワーク障害、サービスごとのデプロイ
  パイプライン）を追加することになる。
- **サーバーレス:** 却下 — このツールにはイベント駆動のトリガーは
  なく、ホスト型の関数としてではなく、ローカルなオンデマンドの CLI
  起動（C2）として動作する必要がある。

**Reversibility:** 将来の意図がホスト型/マルチユーザーモードを追加
する場合（現時点では明示的にスコープ外）、後で容易に取り消せる
（Architecture Patterns の移行パス「モジュラーモノリス →
マイクロサービス: 一度に1モジュールずつ抽出する」）。

### References
- `.claude/knowledge/aidlc-architect-agent/architecture-patterns.md`（Decision Framework、Migration Paths）
- `aidlc/spaces/default/memory/team.md`（Way of Working — トランクベース、単一パッケージ CLI、マルチサービストポロジーなし）

---

## ADR-002: `neverthrow` による Result 型のエラー伝播

### Status
Accepted

### Date
2026-07-25

### Context
`team-practices.md` と NFR3 は、CLI 境界で小規模かつ予測可能な終了
コードの集合（usage / API / storage / report-generation）を要求して
おり、未処理の例外が生の スタックトレースとしてユーザーに届くことが
ないよう求めている。

### Decision
すべてのコンポーネントメソッドは、スローする代わりに（`neverthrow`
ライブラリ経由で）`Result<T, E>` を返す。`CliRunner` が `Result` を
アンラップして `Err` バリアントを `ExitCode` にマッピングする唯一の
場所である。

### Consequences
**Positive:** エラーは各メソッドの型シグネチャの一部となる — 呼び出し
側は `try/catch` を忘れうるのとは違い、`CollectError` の処理を忘れる
ことができない。終了コードのマッピングを正確に1箇所（`CliRunner`）
に集中させ、NFR3 の「失敗カテゴリごとに異なる終了コード」という要件を
慣習だけではなく構造的に満たす。
**Negative:** すべてのコンポーネント作者が `Result` API を一貫して
学習・使用する必要がある。`Err` を返す代わりにスローするコンポーネント
があれば、この ADR が依拠する集中化を静かに壊してしまう。
**Neutral:** `team-practices.md` が既に固定したスタックに加え、
小さなランタイム依存（`neverthrow`）を1つ追加する。

### Alternatives Considered
- **型付き例外をスローし、CliRunner でのみキャッチする:** 説明:
  各レイヤーが `AuthError`/`StorageError` などをスローし、`CliRunner`
  はディスパッチを1つの `try/catch` でラップする。長所: 新規依存なし、
  イディオマティックな JS/TS。短所: 型システム上、すべての呼び出し
  箇所にエラーパスの考慮を強制する仕組みがない。新しい呼び出し箇所で
  `try/catch` を書き忘れると、生の例外がターミナルに漏れてしまい、
  このフェーズの Error Handling ガードレール（「サイレント失敗は許容
  されない」）と NFR3 の両方が警告する事態になる。
- **各レイヤーが直接 `process.exit(code)` を呼ぶ:** 説明: 共有マッピング
  ユーティリティなし。各コンポーネントが自身の終了コードを把握する。
  長所: 間接層がない。短所: 終了コードの割り当てが1つの監査可能な場所
  ではなく、すべてのコンポーネントに散らばる。将来、例えば `Reporter`
  に新しいエラーケースが追加されると、そのコンポーネントは本来知る
  必要のない CLI 全体の終了コード規約を知る必要が生じる。

**Reversibility:** 中程度 — 後で別の Result 型ライブラリや例外に切り
替える場合、すべてのコンポーネントのメソッドシグネチャに手を入れる
必要があるが、境界（`CliRunner` のみが `ExitCode` にマッピングする）
はどちらの場合も維持される。

### References
- `inception/practices-discovery/team-practices.md`（統合境界における Error Handling）
- `inception/requirements-analysis/requirements.md`（NFR3）

---

## ADR-003: 単一の `WorkflowRunRepository`、集約の深さで分割しない

### Status
Accepted

### Date
2026-07-25

### Context
ワークフロー実行はネストされたジョブ/ステップのタイミングデータを
持つ（FR1.4）。`team-practices.md` は `saveWorkflowRun`/
`queryRunsByRepo` スタイルのメソッドを命名しているが、ジョブ/ステップ
データが独自のリポジトリを持つかどうかは規定していない。

### Decision
`WorkflowRun`（ネストされた `JobTiming`/`StepTiming` を含む）を単一の
集約ルート（DDD 用語、`ddd-patterns.md` に従う）として扱い、単一の
リポジトリで対応する1つの `WorkflowRunRepository`。

### Consequences
**Positive:** このシステムのすべてのクエリは実行レベルである
（FR3.1 の集計値はすべて実行単位、あるいは複数実行にまたがって計算
され、ジョブ/ステップレベルで独立してクエリされることはない）—
1つのリポジトリが実際のアクセスパターンに正確に一致する。
**Negative:** 将来、独立したジョブ/ステップクエリ（例:「全実行に
またがる最も遅いステップ」）が必要になった場合、このリポジトリの
インターフェースには既存のメソッドではなく新しいメソッドが必要と
なる。
**Neutral:** なし。

### Alternatives Considered
- **実行メタデータとジョブ/ステップ詳細を別々のリポジトリにする:**
  説明: 2つのリポジトリクラス。長所: ネストされたデータの形状をより
  忠実に反映する。短所: `requirements.md`/`stories.md` のどのクエリ
  も、親の実行から独立してジョブ/ステップデータを必要としない —
  これは対応するアクセスパターンのない分割、つまり投機的な構造に
  なってしまう（アーキテクトのペルソナの「再利用のためではなく変化
  のために設計する」という原則、および「時期尚早な抽象化は時期尚早な
  最適化と同じくらい有害である」という原則による）。

**Reversibility:** 容易 — 本物のジョブ/ステップレベルのクエリが
生じた場合、後で DDD の集約を分割できる（Design Heuristics:「大きな
集約から始め、競合やパフォーマンスの問題に遭遇したら分割する」）。

### References
- `.claude/knowledge/aidlc-architect-agent/ddd-patterns.md`（Aggregates、Design Heuristics）
- `inception/requirements-analysis/requirements.md`（FR3.1）

---

## ADR-004: 事前取得 ID チェックによる増分収集

### Status
Accepted

### Date
2026-07-25

### Context
FR1.5 は「まだ存在しない実行だけ」を取得することを要求しており、これ
は保存時の重複排除よりも強い要件である — 単に DuckDB への冗長な書き
込みだけでなく、冗長な GitHub API 呼び出しを避けることを意味する
（NFR1 の規模目標と GitHub 自身のレート制限に照らして関連性がある、
US2）。

### Decision
`Collector` は GitHub API をページネーションする前に
`WorkflowRunRepository.findExistingRunIds(repo)` を呼び出し、取得時に
既に存在する実行 ID をスキップする。

### Consequences
**Positive:** FR1.5 の文言そのものを直接満たす。繰り返しの起動における
GitHub API 呼び出し量を削減し、レート制限への露出も減らす（US2）。
**Negative:** どの取得処理が始まる前にも事前クエリが必要となる —
たとえ新しい実行が0件だったとしても、`collect` の起動ごとに小さな
レイテンシコストが発生する。
**Neutral:** なし。

### Alternatives Considered
- **全件取得 + 保存時の upsert:** 説明: GitHub から常にすべての
  ページを取得し、保存時に `INSERT ... ON CONFLICT DO NOTHING` を
  行う。長所: `Collector` ↔ `Storage` のやり取りがよりシンプル
  （事前クエリなし）。短所: GitHub API 呼び出しをまったく削減しない
  — これは FR1.5 の文言自体（「まだ存在しないワークフロー実行のみを
  取得する」）と NFR1 の規模目標に矛盾する。数千件の履歴実行を持つ
  リポジトリでは、起動のたびに全件を再取得することは、まさに FR1.5
  が防ごうとしている冗長な呼び出しパターンそのものである。

**Reversibility:** 容易 — 後で upsert ベースの重複排除に切り替えて
も、`Collector` と `WorkflowRunRepository.saveRuns` の内部にしか手を
入れない。公開インターフェースには影響しない。

### References
- `inception/requirements-analysis/requirements.md`（FR1.5、FR2.2）
- `inception/user-stories/stories.md`（US1 AC2、US1 AC4、US2）

---

## ADR-005: `onProgress` コールバックパラメータによる進捗報告

### Status
Accepted

### Date
2026-07-25

### Context
`refined-mockups` は既に（Must-Have の US1 AC として）`collect` が
複数ページにわたる収集中に増分進捗を表示しなければならないことを
確認済みである。このステージの質問フローは当初「内部メッセージバス
なし、イベントシステムなし」を1つのオプションとして提案しており、
これはその AC を実装不可能にしてしまう — この矛盾は、このステージの
Q2 で表面化・解決された（`application-design-questions.md` 参照）。

### Decision
`Collector.collectRuns()` は `onProgress` コールバックパラメータを
受け取り、各ページ処理後に呼び出される。`CliRunner` は上書き型の
ターミナル進捗行を描画する関数を渡す。

### Consequences
**Positive:** メッセージバス、イベントエミッタ、pub/sub システムを
一切導入することなく、確認済みの US1 増分進捗 AC を満たす — 依然と
して単純な同期的インプロセス関数呼び出しのままである（内部サービス
境界なしという ADR-001 の決定と整合する）。
**Negative:** `Collector` のメソッドシグネチャは、単純な
`(repo) => Result<...>` の呼び出しよりもわずかに複雑になる。
**Neutral:** なし。

### Alternatives Considered
- **進捗報告の仕組みを一切設けない:** 説明: `Collector` は最終的な
  `Result` のみを返す。長所: 可能な限りシンプルなシグネチャ。短所:
  `refined-mockups` で既に確認済みの Must-Have AC と直接矛盾する。
  矛盾が特定され次第、却下された。

**Reversibility:** 容易 — これは単一のオプションパラメータであり、
削除や形状の変更が `Collector` と `CliRunner` を超えて波及することは
ない。

### References
- `inception/refined-mockups/mockups.md`（Screen/Surface 1 — collect の happy path）
- `inception/refined-mockups/interaction-spec.md`（CollectResultLine コンポーネント）
- `inception/user-stories/stories.md`（US1）

---

## ADR-006: リトライ/バックオフのロジックは Collector のみに限定

### Status
Accepted

### Date
2026-07-25

### Context
US2 と NFR3 は GitHub API の 429/一時的な失敗に対する指数バックオフ
付きリトライを要求している。`Reporter` と `WorkflowRunRepository` は
外部ネットワーク API を一切呼び出さない（FR2.3、FR3.3）ため、この
ロジックが適用される障害モードを持たない。

### Decision
リトライ/バックオフのロジックは完全に `Collector` の内部にとどまり、
その `@octokit` 呼び出しをラップする。共有の汎用 `RetryPolicy`
ユーティリティは導入しない。

### Consequences
**Positive:** 今日の時点で正確に1つのコンポーネントしか必要として
いない機能について、投機的な共有抽象化を作らない（アーキテクト
ペルソナの「再利用のためではなく変化のために設計する」原則）。
**Negative:** 将来、別のコンポーネントが独自の外部呼び出し障害モード
を持つようになった場合（例えば将来の通知連携）、その時点でリトライ
ロジックを共有ユーティリティへ抽出する必要があり、そのまま再利用
することはできない。
**Neutral:** なし。

### Alternatives Considered
- **別途の共有 `RetryPolicy` ユーティリティ:** 説明: リトライ/
  バックオフを独自のモジュールとして抽出し、どのコンポーネントからも
  使えるようにする。長所: 将来の再利用に備えられる。短所: 時期尚早な
  抽象化 — 今日の時点で2番目の利用者は存在せず、2番目の利用者が必要
  とする形状も不明である。これはアーキテクトペルソナが明示的に警告
  する「時期尚早な抽象化は時期尚早な最適化と同じくらい有害である」
  というアンチパターンそのものである。

**Reversibility:** 容易 — 将来2番目の利用者が現れた場合、`Collector`
のリトライロジックを共有ユーティリティへ抽出することは、`Collector`
の外から見えるインターフェース変更を伴わない純粋なリファクタリング
である。

### References
- `inception/user-stories/stories.md`（US2）
- `inception/requirements-analysis/requirements.md`（NFR3）
