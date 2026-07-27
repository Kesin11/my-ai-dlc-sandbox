# Application Design — 質問

> ステージ: application-design (inception)。リード: aidlc-architect-agent。
> サポート: aidlc-aws-platform-agent, aidlc-design-agent。スコープ: workshop
> (Standard depth)。ソースコンテキスト:
> `inception/requirements-analysis/requirements.md`,
> `inception/user-stories/stories.md`,
> `inception/practices-discovery/team-practices.md`,
> `inception/refined-mockups/` の各成果物。
>
> `team-practices.md` はすでに技術スタック（TypeScript/Node.js、
> `@octokit`、DuckDB、`commander`、`chart.js`）と**レイヤーをミラーした
> ソース構造**を確定している: Collection レイヤー（`@octokit` を隔離）、
> Storage レイヤー（DuckDB 上のリポジトリインターフェース）、Reporting
> レイヤー（Storage のみに依存）、そして CLI レイヤー。このステージの
> 役割は、その既に確定済みの構造を具体的なコンポーネント/サービス/
> インターフェースへと形式化することが中心であり、再決定することでは
> ない。このプロジェクトには AWS/クラウドインフラは存在しない
> （ローカル CLI のみ。NFR5 / `team-practices.md` の Deployment 節による）
> ため、aidlc-aws-platform-agent がここで貢献できるサービスマッピングは
> なく、暗黙にスキップするのではなく明示的にその旨を記載する。

## Q1. 3つの命名済みレイヤーを超えたコンポーネント境界

`team-practices.md` は3つのレイヤー（Collection、Storage、Reporting）に
加えて CLI のエントリポイントを命名している。CLI レイヤー自体をさらに
コンポーネントへ分割すべきか、それとも単一の薄いコンポーネントとして
扱うべきか？

- A. 単一の `CliRunner` コンポーネント: 引数をパースし、`collect` または
     `report` にディスパッチし、エラーを終了コードにマッピングする —
     それ以上の内部分割はしない。
- B. 2つのコンポーネントに分割: `CollectCommand` と `ReportCommand`、
     それぞれが自身の引数パースとオーケストレーションを持ち、小さな
     `ExitCode`/エラーマッピングユーティリティを共有する。
- X. その他（内容を記載してください）

[Answer]: A

## Q2. コンポーネント間の通信パターン

これは単一プロセスの CLI であり（これらのコンポーネント間にネットワーク
境界は存在せず、Architecture Patterns の Decision Framework の言う分散
システムでもない）：

- A. コンポーネント間の直接的なインプロセス関数/メソッド呼び出し（例:
     CLI レイヤーが Collection レイヤーのエクスポート関数を直接呼び出す）
     — 内部メッセージバスなし、イベントシステムなし。
- B. A と同様だが、Collection レイヤーが進捗コールバック/イベントを発行
     し、CLI レイヤーがそれを購読する（`refined-mockups` にある増分進捗の
     ターミナル出力に必要）。
- X. その他（内容を記載してください）

[Answer]: B

**明確化（回答前に解決された矛盾）:** 元の文言のオプション A（「内部
メッセージバスなし、イベントシステムなし」）のままでは、Collection
レイヤーが `refined-mockups` で既に確認済みの Must-Have である増分進捗の
受け入れ基準（US1）を満たす手段がなくなってしまう。B はメッセージバスや
分散イベントシステムを導入するものではない — これは依然として単純な
インプロセス関数呼び出しであり、唯一の追加点は Collection レイヤーの
collect 関数への `onProgress` コールバックパラメータ（例:
`collectRuns(repo, { onProgress })`）であり、これを CLI レイヤーが渡して
上書き型の進捗行を駆動する。

## Q3. Storage レイヤーのインターフェース形状（DDD によるリポジトリパターン）

`team-practices.md` は `saveWorkflowRun`/`queryRunsByRepo` スタイルの
メソッドを明示的に命名している。Storage レイヤーは以下のどちらであるべきか:

- A. 単一の `WorkflowRunRepository` インターフェース/クラスで、
     `saveRuns(runs)`、`findExistingRunIds(repo)`、
     `queryRunsByRepo(repo)` のようなメソッドを持つ — 1つの集約ルート
     （WorkflowRun）、1つのリポジトリ。
- B. 2つの別々のリポジトリ: 1つは実行メタデータ用、もう1つはジョブ/
     ステップ単位のタイミング詳細用で、実行がネストされたジョブ/
     ステップデータを持つことを反映する。
- X. その他（内容を記載してください）

[Answer]: A

## Q4. 増分収集/重複排除戦略（FR1.5, FR2.2）

「まだ存在しない実行だけを取得する」をコンポーネント間の相互作用レベル
でどのように実装すべきか？

- A. Collection レイヤーは GitHub API を呼び出す前に、対象リポジトリで
     既に収集済みの実行 ID の集合を Storage レイヤーに問い合わせ、
     その集合に含まれない実行のみをリクエスト/保存する（GitHub API
     呼び出しを最小化するが、事前の ID 一覧取得クエリが必要）。
- B. Collection レイヤーは常に GitHub からすべてのページを取得し、
     Storage レイヤーの保存処理が実行ごとに upsert（INSERT ... ON
     CONFLICT DO NOTHING）を行う — コンポーネント間の相互作用は単純だが、
     GitHub API 呼び出しを削減しない点が「まだ存在しない実行だけを取得
     する」という要望（FR1.5 の文言自体が、単なる保存時の重複排除では
     なく取得時のフィルタを想定していることを示唆している）と矛盾する
     — おそらく誤りとしてフラグを立てる。
- X. その他（内容を記載してください）

[Answer]: A

## Q5. エラーハンドリング/終了コード契約の所有者

`team-practices.md` と `requirements.md`（NFR3）はいずれも、明確に区別
された終了コード（usage / API / storage / report-generation）を求めて
いる。このマッピングはどこに置くべきか？

- A. CLI レイヤーに単一の共有 `ExitCode` enum + エラーマッピング
     ユーティリティを置き、すべてのコンポーネントのエラーがそこを通る
     ようにする（各レイヤーは型付きエラー — 例: `AuthError`、
     `StorageError` — をスローし、CLI レイヤーのみが型を終了コードに
     マッピングする）。
- B. エラーが発生した際に各レイヤーが自ら直接 `process.exit(code)` を
     呼び出す — 共有マッピングユーティリティなし。
- X. その他（内容を記載してください）

[Answer]: X — `neverthrow` ライブラリを使用する: 各レイヤーはスロー
する代わりに `Result<T, E>`（型付きエラーユニオン、例:
`AuthError | StorageError | ...`）を返す。CLI レイヤーだけが
`Result` をアンラップし（`.match()`/`.isErr()` 経由）、`Err` バリアント
を `ExitCode` にマッピングする唯一の場所となる。所有権/集中化の意図は
オプション A と同じだが、例外スローの代わりに Result 型の伝播を使う。

## Q6. リトライ/バックオフのコンポーネント所有権（US2, NFR3）

429/一時的エラーに対する指数バックオフ付きリトライロジックはどこに
置くべきか？

- A. Collection レイヤーの内部のみ（自身の `@octokit` 呼び出しをラップ
     する）— Storage と Reporting レイヤーは外部 API を呼び出さない
     ためリトライロジックを持たない。
- B. どのレイヤーからでも使える共有の `RetryPolicy` ユーティリティとして
     分離する。現状は Collection レイヤーのみが必要としているとしても。
- X. その他（内容を記載してください）

[Answer]: A

## Q7. アーキテクチャスタイルの確認

すでに確定済みのレイヤーをミラーした構造と Architecture Patterns の
決定フレームワーク（「証明されない限りモジュラーモノリスから始める」）を
踏まえて:

- A. モジュラーモノリス: 単一のデプロイ可能な CLI バイナリ/パッケージ
     で、内部の Collection/Storage/Reporting/CLI のモジュール境界は
     TypeScript のモジュール構造とインポート規律によって強制される
     （コンポーネント間にランタイムのプロセス境界はない）。
- X. その他（内容を記載してください）

[Answer]: A

## Q8. このステージにおける AWS/クラウドインフラのスコープ

確認: NFR5 と `team-practices.md` の Deployment 節がこれをローカル
専用の CLI ツールとして固定し、サーバコンポーネントも配布/公開
パイプラインも存在しないため、`aidlc-aws-platform-agent` のこの
ステージへの貢献は以下であるべきか:

- A. なし — クラウドコンポーネントを持たないツールのために AWS の
     サービスマッピングを作り出すのではなく、設計成果物に「クラウド
     インフラは適用されない」と明示的に記載する。
- X. その他（内容を記載してください — 例えば、将来のクラウドホスティング
     計画がありこのステージがそれを考慮すべき場合）

[Answer]: A

## 統合サマリー確認

prompt: "成果物を生成する前に、これらすべてが正しいか確認しますか？"
header: 確認
multiSelect: false
options:
  - label: 正しい
    description: この回答から成果物を生成する
  - label: 変更を要求
    description: 生成前に1つ以上の回答を修正する

[Answer]: 正しい
