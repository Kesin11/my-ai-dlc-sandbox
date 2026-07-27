# コンポーネント — GitHub Actions Workflow Run Analyzer CLI

> ソース: `application-design-questions.md`（8個の質問、回答済みかつ
> 「正しい」で確認済み）。参照:
> `inception/requirements-analysis/requirements.md`、
> `inception/user-stories/stories.md`、
> `inception/practices-discovery/team-practices.md`。
> `team-practices.md` が既に確定済みの、レイヤーをミラーしたソース
> 構造（Collection / Storage / Reporting / CLI）を具体的なコンポーネント
> へ形式化する。

アーキテクチャスタイル: **モジュラーモノリス**（Q7 = A）— 単一の
デプロイ可能な CLI パッケージであり、モジュール境界は TypeScript の
インポート規律によって強制される。コンポーネント間にランタイムの
プロセス境界はない（Architecture Patterns の決定フレームワーク
「証明されない限りモジュラーモノリスから始める」に従う — この
プロジェクトは開発者向けの単一バイナリであり、独立したスケーリング
や独立したデプロイの必要性はない）。

このコンポーネント群にクラウド/AWS インフラは適用されない（Q8 = A）
— これは NFR5 と `team-practices.md` の Deployment 節に従う
ローカル専用の CLI ツールである。`aidlc-aws-platform-agent` はここで
貢献できるサービスマッピングを持たない。

## コンポーネント: CliRunner

**目的:** 単一の CLI エントリポイント（Q1 = A — コマンドごとの
コンポーネントへのさらなる分割はしない）。`commander` 経由で引数を
パースし、Collector または Reporter へディスパッチし、`Result` を
アンラップしてその `Err` バリアントをプロセス終了コードにマッピング
する唯一の場所である（Q5）。

**責務:**
- 引数のパースとバリデーション（リポジトリの owner/repo、FR4.1 に
  より必須）— 引数が欠けている/不正な場合、Collector/Reporter を
  呼び出す前に usage-error の終了コードで失敗する（US5 AC4）。
- 1回の呼び出しにつき正確に1つの操作をディスパッチする: `collect`
  または `report`（FR4.2、US5 AC2）— 結合/対話モードなし。
- Collector の `onProgress` コールバックを購読し、単一の上書き型
  ターミナル進捗行を描画する（`refined-mockups` の
  `CollectResultLine` コンポーネントに従う、Q2 = B）。
- Collector/Reporter が返す `Result<T, E>` をアンラップし、`Err`
  バリアントを `team-practices.md` のエラーマッピング規約
  （usage / API / storage / report-generation）で命名された終了
  コードの1つにマッピングする（Q5、NFR3）。
- どのエラーパスでも `GITHUB_TOKEN` の値をログ出力・echo することは
  決してない（US6 AC2）。

**インターフェース（公開 API 表面）:** `component-methods.md` 参照。

**境界:** 永続的なものは何も所有しない。GitHub や DuckDB とは決して
直接やり取りしない — 常に Collector/Reporter を経由する。

## コンポーネント: Collector

**目的:** Collection レイヤー（`team-practices.md` の Code Style —
「このレイヤーの外は誰も API クライアントを直接インポートしない」
に従い、すべての `@octokit` 使用を隔離する）。GitHub Actions の
ワークフロー実行データを取得し、永続化のために Storage へ渡す。

**責務:**
- `GITHUB_TOKEN` から取得したトークンを使って GitHub API に認証する
  （FR1.2、US6 AC1）— CLI 引数や設定ファイル経由でトークンを受け付ける
  ことは決してない。
- GitHub をページネーションする前に、対象リポジトリについて既に
  収集済みの実行 ID の集合を Storage に問い合わせ（Q4 = A）、その後
  まだ存在しない実行のみをリクエスト/永続化する（FR1.5、US1 AC2）
  — その集合が空である場合（初回収集、US1 AC4）の正しい振る舞いも
  含む。
- 最初のページで止まるのではなく、利用可能なすべての GitHub API
  ページをページネーションする（US1 AC5、NFR1 の規模目標）。
- 各ページ処理後に `onProgress` コールバックを呼び出し、実行中の
  カウントとページ番号を報告する（Q2 = B。イベントバスを導入する
  ことなく US1 の増分進捗 AC を満たす）。
- 429/一時的なネットワークエラーには指数バックオフで最大3回リトライ
  し、401/403/404 では即座に（リトライなしで）失敗する（Q6 = A、
  US2 AC1/AC2、NFR3）。リトライ/バックオフのロジックはこのコンポーネ
  ントのみに限定される — Storage と Reporter は外部 API を呼び出さ
  ないためリトライロジックを持たない。
- 実行ごとに次を収集する: 全体の所要時間、ジョブ単位の所要時間、
  ステップ単位の所要時間、結論（conclusion）、再実行回数、トリガー
  種別（FR1.4）。
- スローする代わりに `Result<CollectSummary, CollectError>`（Q5）
  を返す。`CollectError` は認証失敗、リトライ枯渇、非一時的な API
  エラーをカバーする型付きユニオンである。

**境界:** `@octokit` をインポートする唯一のコンポーネント。Storage
とは `WorkflowRunRepository` インターフェース経由でやり取りし、
DuckDB に直接書き込むことはない。

## コンポーネント: Reporter

**目的:** Reporting レイヤー（Storage のクエリインターフェースのみに
依存し、Collector には決して依存しない — `team-practices.md` の
「レポートは GitHub API を再度叩くことなく、既に収集済みのデータから
再生成できる」に従う）。HTML および JSON のレポートを生成する。

**責務:**
- Storage からのみ既に収集済みのデータを読み取る — レポート生成中に
  GitHub API を呼び出すことはない（FR2.3、FR3.3）。
- 対象リポジトリのストアが0行であれば、レポートを生成する代わりに
  `EmptyStoreError` を（`Result` 経由で）返す（FR3.5、US3 AC3）—
  `CliRunner` はこれを「まず collect を実行してください」という
  メッセージとして描画する。
- `chart.js` を使って HTML レポートを生成する: ダッシュボードグリッド
  レイアウト（2x2 のメトリクスグリッド + 実行一覧テーブル）で、
  `refined-mockups` の `ReportDashboard` と `RunsTable` コンポーネント
  に正確に一致させる（`refined-mockups-questions.md` の Q1 = D）。
- `runs` / `summary` / `generatedAt` のトップレベルフィールドを持つ
  整形済みの JSON レポートを生成する（US4 AC3、
  `refined-mockups-questions.md` の Q7 = A）。
- 両方のフォーマットを独立して生成する — 一方のフォーマットの書き込み
  失敗が他方を黙ってスキップさせることはない（FR3.3/NFR3、US4 AC2）。
  `ReportOutcome` として返され、フォーマットごとに独立した `Result`
  を1つずつ持つ（`component-methods.md` 参照）。これは単一のトップ
  レベル `Result<T,E>` では HTML 成功/JSON 失敗という部分的な結果を
  表現できないためである。
- ゼロ除算を起こすことなく、成功件数ゼロ/全キャンセルという境界
  ケースを処理する（US3 のゼロデータ境界 AC）。
- 非決定的な内容（行の並び順。`generatedAt` のみが意図的に可変な
  フィールド）を正規化し、同じデータに対する繰り返し実行がそれ以外の
  点でバイト同一になるようにする（US3 AC4、`team-practices.md` の
  スナップショットテスト戦略に従う）。

**境界:** `@octokit` をインポートすることは決してない。Collector が
使用するのと同じ `WorkflowRunRepository` インターフェース経由で
Storage とやり取りする。

## コンポーネント: WorkflowRunRepository（Storage レイヤー）

**目的:** Storage レイヤー — すべての SQL と DuckDB の接続処理を
リポジトリスタイルのインターフェースの背後に隔離する
（`team-practices.md` の「生の SQL や接続オブジェクトを漏らすのでは
なく...リポジトリスタイルのインターフェースを公開する」に従う）。

**責務:**
- 収集されたワークフロー実行（ネストされたジョブ単位/ステップ単位の
  タイミングデータを含む）をローカルの DuckDB ファイルに永続化する
  （FR2.1）。
- 実行ごとに安定した識別子（GitHub の実行 ID）を提供し、増分収集を
  サポートする（FR2.2）。
- `findExistingRunIds`（Collector が Q4 の事前取得重複排除チェックに
  使用）と `queryRunsByRepo`（Reporter が使用）を公開する。
- 複数行の書き込みをトランザクションでラップし（`team-practices.md`
  の DuckDB エラーハンドリングガイダンスに従う）、ディスクフル/
  権限/スキーマ不整合のエラーを通常の制約違反とは区別して、スロー
  する代わりに `Result<T, StorageError>`（Q5）として表面化させる。

**境界:** DuckDB の Node バインディングをインポートし SQL を書く
唯一のコンポーネント。単一の `WorkflowRunRepository`（Q3 = A）—
run/job-step の別々のリポジトリには分割されていない。このシステム
のすべてのクエリは実行レベルであり（FR3.1 の集計値）、実行のネスト
されたジョブ/ステップデータには2つ目のリポジトリを正当化するような
独立したクエリパスが存在しないためである。

## レビュー

**レビュアー:** aidlc-architecture-reviewer-agent

**判定: READY**

イテレーション1は NOT-READY を返した: `component-methods.md` の
`Reporter.generateReports()` が存在しない「Reviewer note」を参照
しており、フラットな `ReportError` ユニオンは HTML 成功/JSON 失敗
という部分的な結果を表現できなかった（`Result<T,E>` は二値の成功/
失敗であるため）— これは US4 AC2 の「他方のフォーマットの生成が
黙って省略されない」という要件を、仕様上実装不可能なままにしていた。
また、`decisions.md` の6つの ADR すべてに、adr-template で必須と
されている `Date` と `References` の節が欠けていた。

フラットな戻り値の型を `Result<ReportOutcome, EmptyStoreError |
UsageError>` に置き換えることで修正した。ここで `ReportOutcome` は
出力フォーマットごとに独立した `Result` を1つずつ持ち、外側の
`Result` は書き込み前に中断する2つのケースのみをカバーする。
`CliRunner.handleReport` は現在、両方のフォーマットの結果を独立して
検査する。6つの ADR すべてに `Date` と `References` の節を追加した。

イテレーション2は、`component-methods.md` と本ファイルの間で修正が
一貫して参照されており、古い `ReportError`/`ReportSummary` の参照が
残っていないことを再検証した。`component-dependency.md` は変更不要
であることも確認した（レポートフローについては元々フォーマットに
依存しない記述だったため）。6つの ADR すべてが整った `Date`/
`References` の節を持つことも確認した。`requirements.md`/
`stories.md` を超えるスコープの捏造は見つからず、依存関係グラフは
非巡回で本文の記述と整合しており、`onProgress` の進捗報告の修正
（ADR-005）は `refined-mockups` の `CollectResultLine` コンポーネント
との整合性が検証された。Units Generation の前にフォローアップは
不要。
