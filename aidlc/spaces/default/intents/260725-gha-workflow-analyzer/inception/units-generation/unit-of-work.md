# Unit of Work — GitHub Actions Workflow Run Analyzer CLI

> Source: `units-generation-questions.md`（6件の質問、回答済みで「これで正しい」で
> 確認済み。「Approve Plan」でプラン承認済み）。`inception/application-design/{components,component-methods,services,
> component-dependency,decisions}.md`、`inception/requirements-analysis/
> requirements.md`、`inception/user-stories/stories.md` を参照している。

## 分解の根拠

Q1/Q3で矛盾を解消した。このワークショップスコープ・単独開発者向けのCLIツールには、
独立デプロイや独立スケーリングの要求がない（`decisions.md` のADR-001による
モジュラーモノリスの決定に基づく）ため、Units Generationでは
`application-design` の4つのコンポーネント
（CliRunner、Collector、Reporter、WorkflowRunRepository）を
個別のUnit of Workに分割しない。この4つはすべて、単一のUnit内部にある
コンポーネント境界のまま維持される。粗い粒度（Q2）はこのスコープに対する
意図的な選択である。ここで複数のUnitを導入すると、`requirements.md`/`stories.md`
のいずれもコンポーネントの独立デリバリーを要求していないにもかかわらず、
対応する必要性のないUnit間の調整の儀式（契約、独立したビルド/テスト/デプロイ）
が発生してしまう。

## Unit: cli-analyzer

**説明:** GitHub Actions Workflow Run Analyzer CLI 全体 —
GitHub Actions APIからワークフロー実行データを収集し、ローカルのDuckDBファイルに
永続化し、そのデータからHTML/JSONレポートを生成する、npmでインストール可能な
単一のコマンドラインツール。

**境界:** アプリケーション全体を所有する。内部的には、`application-design`
ですでに固定された4つのコンポーネント境界
（CliRunner、Collector、Reporter、WorkflowRunRepository）に沿って
整理されている ── これらは（`team-practices.md` のレイヤーミラー型ソース構造に
基づき）TypeScriptのインポート規律によって強制される実際のモジュール境界のままだが、
Construction/Delivery Planningの目的上は別々のUnit of Workとして扱わない。

**責務（このUnitが所有し提供するもの）:**
- CLI引数のパースとコマンドディスパッチ（`collect` / `report`）— FR4.1, FR4.2
- ページネーション、リトライ/バックオフ、増分（収集済み実行の）フィルタリングを
  伴うGitHub Actions APIの収集 — FR1.1–FR1.5, NFR3
- トランザクショナルな書き込みを伴うローカルDuckDB永続化 — FR2.1–FR2.3
- HTMLレポート生成（`chart.js` ダッシュボード）— FR3.1, FR3.3, FR3.4
- JSONレポート生成 — FR3.2, FR3.3
- `GITHUB_TOKEN` 環境変数によるクレデンシャル処理、ログ出力は一切しない
  — FR1.2, NFR2, US6

**デプロイモデル:** スタンドアロン — 単一のnpmインストール型CLIバイナリ
（Q5 = A）。共有や埋め込みはしない。このスコープでは共有・埋め込み対象となる
他のUnitが存在しない。

**相対的な複雑度見積もり:** L — 4つのコンポーネントすべて、リトライロジックを伴う
GitHub API連携、DuckDBストレージ、デュアルフォーマットのレポート生成をカバーする。
XLではない。分散システムでもなく、マルチリポジトリ/マルチユーザーの複雑さもない
（`requirements.md` のOut of Scopeによる）。また、モジュラーモノリスのスタイルにより
内部の複雑さは組み合わせ的ではなく線形にとどまる。

**Unit種別:** `service`（Q6 = A）— デプロイされる実行ファイル（CLIバイナリ自体）。
Constructionの設計成果物マトリクス（functional-design、nfr-requirements、
nfr-design）を一式すべて持つ。`infrastructure-design` は、これがクラウド
インフラを設計する必要のないローカル専用CLIであることから、`services.md`
の「AWSやその他のクラウドサービスなし」という結論（`application-design`
のQ8 = A）に従い、Construction時点でスコープ外/スキップと報告されることが
見込まれる。

**実装上の注意点と制約:**
- 内部のビルド順序（このステージのNOTEにある「2.7はトポロジーのみを記述する」
  という記述により、Delivery Planningの経済的シーケンシングを拘束するものではない）:
  `WorkflowRunRepository`（ストレージ）を最初に実装する。`Collector` と
  `Reporter` の両方がこれに依存するため → 次に `Collector` と `Reporter`
  （互いに独立しているため、Unit内でどちらの順序でも、または並行して実装可能）
  → 最後に `CliRunner`。両者に依存し、統合ポイントであるため（Q3、解決済み）。
- コンポーネント間のすべての契約は、`component-methods.md`（Q4 = A）で
  すでに固定されたメソッドシグネチャそのものである ── ここで新たな契約面は
  導入しない（`collectRuns`、`generateReports`、`findExistingRunIds`、
  `saveRuns`、`queryRunsByRepo`）。
- エラー伝播はエンドツーエンドで `neverthrow` の `Result<T, E>` パターンを
  使用する（ADR-002、`aidlc/spaces/default/memory/project.md` のCode Style
  項目）── すべての内部境界は `Result` を返し、`CliRunner.run()` のみが
  プロセスの `ExitCode` にアンラップする。
- `GITHUB_TOKEN` は `Collector` によって一度だけ読み込まれ、CLI引数として
  渡されることも永続化されることもない（US6）。

## Review

**Reviewer:** aidlc-architecture-reviewer-agent

**Verdict: READY**

Iteration 1ではNOT-READYとなった。`unit-of-work-dependency.md` の「Build
order」セクションが、このステージ自身のNOTE「2.7は単一の推奨ビルド順序を
選定したりクリティカルパスを特定したりは『しない』」を引用しておきながら、
直後にそれに違反する形で、Delivery Planningの決定は「これがウォーキング
スケルトン／唯一の最初の（そして唯一の）Boltのスコープであることを確認する
だけになる」と主張していた ── これはトポロジーに関する記述ではなくBolt数
に関する主張であり、`team.md` のWalking Skeletonセクション（複数形の
「remaining Bolts」がどう実行されるかを決めるラダープロンプトを想定している）
と矛盾していた。さらに、`unit-of-work-story-map.md` は、US3の依存関係に
関して食い違う2つの上流シグナル（自身の `Dependencies: US1` フィールドと、
`stories.md` のサマリー図がUS3をUS1ではなくUS5から分岐する兄弟として
描いている点）を、その食い違いを明示することなく暗黙に混ぜ合わせていた。

Build orderセクションを書き直すことで修正した。単一Unitでエッジがゼロで
ある以上、Unit間の順序制約は存在しないという点のみを述べるようにし、
Bolt数やスライシングは完全にDelivery Planningに委ねる形にした。
`unit-of-work-story-map.md` では、`stories.md` におけるUS3依存関係の
不整合を明示的に指摘し、このステージは図の読み方（US3はUS1ではなくUS5に
依存する）に従うとした。US3の受け入れ基準は、すでに収集済みのデータが
存在していることのみを必要とする ── これはビルド順序の依存関係ではなく
データ可用性の前提条件である ── とし、その選択の根拠を示した。

Iteration 2では、両方の修正について、修正内容の記述だけでなく実際の
成果物のテキストと `stories.md` のソース行そのものを突き合わせて独立に
再検証し、編集した両ファイルにBolt数／クリティカルパスに関する記述が
残っていないか（見つからず）、他箇所への影響（見つからず）を再走査した。
また、fenced YAMLのエッジブロック、すべてのFR/NFR/US参照、および
`kind: service` の根拠付けが、スキーマとして妥当かつ正確なままであることを
確認した。Delivery Planningに進む前のフォローアップは不要。
