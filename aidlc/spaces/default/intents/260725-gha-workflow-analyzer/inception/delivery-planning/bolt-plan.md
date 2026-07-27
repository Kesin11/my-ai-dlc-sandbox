# Bolt Plan — GitHub Actions Workflow Run Analyzer CLI

> ソース: `delivery-planning-questions.md`（6個の質問、回答済みかつ
> 確認済み）。参照: `inception/requirements-analysis/requirements.md`、
> `inception/user-stories/stories.md`、`inception/application-design/
> components.md`、`inception/units-generation/unit-of-work.md`、
> `inception/units-generation/unit-of-work-dependency.md`、
> `inception/practices-discovery/team-practices.md`。

このプロジェクトには単一の Unit of Work（`cli-analyzer`、ユニット間の
依存エッジはゼロ — `unit-of-work-dependency.md` 参照）がある。ここでの
Delivery Planning の役割は、純粋にその1つの Unit の*内部*における
経済的な Bolt 分割である — 同じコードベースを拡張する薄い垂直スライス
として、いくつの Bolt を、どの順序で行うか。`team.md` の Walking
Skeleton 節（`skeleton: on`）に従い、最初の Bolt はゲート付きの
walking skeleton であり、Q1/Q2/Q3 により、残りの作業は2つのさらなる
逐次的な Bolt に分割される。

**Way of Working の上書き（Q6）:** この intent におけるすべての Bolt
ブランチは `main` ではなく **`aidlc_v2`** をベースにし、squash-merge
する — これは `org.md`/`team.md` のデフォルトのトランクに対する明示的
なプロジェクトレベルの修正である。

## Bolt シーケンス

### Bolt 1 — Walking Skeleton（ゲート付き、人間の承認必須）

**Unit(s) of Work:** `cli-analyzer`（部分的 — 最も薄いエンドツーエンド
のスライス）

**Walking skeleton:** はい。`team.md` に従い、3つの外部統合境界すべて
を1つの薄いスライスでエンドツーエンドに検証する:
**GitHub API 取得 → DuckDB 保存 → 最小限のレポート出力**。

**スコープ:**
- `Collector`: 環境変数の `GITHUB_TOKEN` を使い、単一リポジトリの
  ワークフロー実行を GitHub Actions API から1ページ分取得する
  （FR1.1、FR1.2、NFR2、US6）。リトライ/バックオフ/ページネーション
  はまだ実装しない — それは Bolt 2 で行う。
- `WorkflowRunRepository`: 取得した実行をローカルの DuckDB ファイルに
  永続化する（FR2.1）。バッチのトランザクション書き込み。
- `Reporter`: 最小限のレポートを生成する（JSON は skeleton の
  「最小限のレポート出力」として許容される — 完全な HTML ダッシュ
  ボードは Bolt 3）。DuckDB からデータを読み戻してレンダリングできる
  ことを証明する（FR3.2 部分）。
- `CliRunner`: この最小パスのために2つのコマンド（`collect`、
  `report`）をエンドツーエンドで結線する（FR4.1、FR4.2 部分）。
- `unit-of-work.md` に従った内部ビルド順序: `WorkflowRunRepository`
  を最初に、次に `Collector`/`Reporter`、最後に統合ポイントとして
  `CliRunner`。

**Definition of Done:**
- `npm run collect` が GitHub API 経由で実際のワークフロー実行データ
  を1ページ分取得し、ローカルの DuckDB ファイルに書き込む。
- `npm run report` がその DuckDB ファイルを読み取り、JSON レポート
  を stdout またはファイルに出力する。
- 1つのエンドツーエンドのスモークテストがフルパスを検証する
  （`team.md` に従い「リポジトリ内で意図的に最初のテストファイルと
  する」）。
- このBolt以降、すべての内部境界で `neverthrow` の `Result<T, E>`
  伝播を使用する（ADR-002、`project.md`）。

**Confidence hypothesis:** 3つの外部統合境界（GitHub API、DuckDB、
レポート出力）を、アーキテクチャ上の驚きなく単一プロセス内で結線
できる — これが機能すれば、残りの2つの Bolt は再設計ではなく、
加算的な堅牢化/拡張になる。

**Expected demo:** 実際の（またはフィクスチャの）リポジトリに対して
`collect` を実行し、次に `report` を実行して、永続化された実行データ
を反映した JSON 出力を示す。

**Mob:** `aidlc-developer-agent`（AI のみ — この workshop スコープの
intent には `team-formation` の成果物が存在しない。Q5 = A）。

**Gate:** 常にゲートあり（walking-skeleton ゲート、
`stage-protocol.md` §Construction Bolt gates に従う）— その後の
自律モードの選択にかかわらず、人間の承認が必須。

---

### Bolt 2 — Collection Hardening

**Unit(s) of Work:** `cli-analyzer`（継続 — 同じコードベース、Bolt 1
の `Collector`/`CliRunner` をそのまま拡張）

**Walking skeleton:** いいえ。

**スコープ:**
- `Collector`: すべてのワークフロー実行にわたる完全なページネーション
  （FR1.1）、レート制限と一時的なネットワーク障害に対するリトライ/
  バックオフ（FR1.5、NFR3）、認証失敗（401/403）とnot-found（404）
  では `team.md` のエラーハンドリング規約に従い明確なメッセージで
  即座に失敗する。
- `WorkflowRunRepository`: 増分収集 — 既に収集済みの実行 ID を永続化
  前にフィルタリングし（FR1.3 領域、`component-methods.md` に従う
  `findExistingRunIds`）、`collect` の再実行が冪等であり新しい実行
  のみを取得するようにする（FR1.4）。
- CLI 境界でのエラーマッピング: `CliRunner` は収集失敗を
  `project.md` のエラーマッピング規約（usage / API / storage /
  report-generation エラー）に基づく小さな終了コードの集合にマッピング
  する。

**Definition of Done:**
- 1ページ分より多くのワークフロー実行を持つリポジトリに対して
  `collect` を実行すると、すべてをうまくページネーションする。
- シミュレートされたレート制限（429）レスポンスが、失敗ではなく
  バックオフ・リトライをトリガーする。
- `collect` を連続して2回実行しても DuckDB 内で行が重複しない。
- 認証失敗が、スタックトレースではない明確な CLI エラーメッセージ
  を生成する。

**Confidence hypothesis:** 収集レイヤーが、実運用で実際に直面する
であろう2つの現実的な障害モード — 複数ページの結果セットと GitHub
のレート制限 — に対して、手動介入やデータ重複なしに耐えられる。

**Expected demo:** 100件以上の履歴実行を持つリポジトリに対して
`collect` を実行し、完全にページネーションする。直後に再度 `collect`
を実行すると、新規行が0件であることを示す。

**Mob:** `aidlc-developer-agent`（AI のみ、Q5 に従う）。

**Gate:** `Construction Autonomy Mode` に従う（Bolt 1 のゲートが
承認された後のladder promptで設定）— このBoltが2番目に実行される
根拠は `risk-and-sequencing-rationale.md` を参照。

---

### Bolt 3 — Full Reporting

**Unit(s) of Work:** `cli-analyzer`（継続 — Bolt 1 の `Reporter` を
そのまま拡張。`Collector`/`Repository` への変更なし）

**Walking skeleton:** いいえ。

**スコープ:**
- `Reporter`: `chart.js` を使った完全な HTML ダッシュボード
  （FR3.1、FR3.4）、Bolt 1 で開始した JSON レポートフォーマットを
  完全なスキーマに仕上げる（FR3.2）、そしてクラッシュしたり誤解を
  招く空のチャートを出す代わりに、空のストアケース（まだ実行が
  収集されていない）を区別して処理する（FR3.3）。
- レポート出力のファイル I/O エラーハンドリング: 出力パスが書き込み
  不可な場合とディスクフルを明示的に処理し、一方のフォーマット
  （HTML または JSON）の書き込み失敗が他方を黙って捨てないようにする
  （`project.md` のエラーハンドリング規約に従う）。
- レポート生成器のゴールデンファイル/スナップショットテスト。
  タイムスタンプと行の並び順を正規化し、スナップショットがフレーキー
  にならないようにする（`team.md` の三層テスト境界戦略、tier 3 に
  従う）。

**Definition of Done:**
- `report` が同じ DuckDB データから、HTML ダッシュボード（少なくとも
  1つの `chart.js` チャートを含む）と JSON レポートの両方を生成する。
- 空の DuckDB ファイルに対して `report` を実行すると、クラッシュや
  空のチャートではなく、両方のフォーマットで明確な「データ未収集」
  状態を生成する。
- スナップショットテストが繰り返し実行にわたって決定的にパスする。

**Confidence hypothesis:** デュアルフォーマットのレポーティング
レイヤー — 最もユーザーに見える成果物（ユーザー向け HTML ダッシュ
ボード）— が実際に収集されたデータに対して完全かつ正しく動作し、
初回ユーザーが実際に遭遇するであろう空のストアの境界ケースでも
優雅に劣化する。

**Expected demo:** 生成された HTML ダッシュボードをブラウザで開き、
実際に収集されたデータからのワークフロー実行チャートを示す。空の
ストアケースがエラーではなくフレンドリーなメッセージを描画すること
を示す。

**Mob:** `aidlc-developer-agent`（AI のみ、Q5 に従う）。

**Gate:** `Construction Autonomy Mode` に従う — Bolt 2 と同様。
これが最後の Bolt であり、そのゲートが承認された後 Construction は
完了する。

---

## サマリーテーブル

| Bolt | スライス | Walking Skeleton | ゲート |
|------|-------|-------------------|------|
| 1 | GitHub 取得 → DuckDB 保存 → 最小限（JSON）レポート | はい | 常に（必須） |
| 2 | 収集の堅牢化（ページネーション、リトライ/バックオフ、増分フィルタ） | いいえ | 自律モードに従う |
| 3 | 完全なレポーティング（HTML ダッシュボード + 完全な JSON + 空ストア処理） | いいえ | 自律モードに従う |

合計: 単一の `cli-analyzer` Unit of Work 内に3つの Bolt、厳密に逐次
実行（Q3 はレビュー再開時に A へ修正 — 各 Bolt は前の Bolt のコード
をそのまま拡張する。並列の Construction ワークストリームはない）。
