# コード生成計画 — Unit: cli-analyzer

> ソース: `functional-design/{business-logic-model,business-rules,domain-entities}.md`,
> `nfr-design/{performance-design,security-design}.md`,
> `nfr-requirements/{reliability-requirements,tech-stack-decisions}.md`,
> `inception/application-design/{components,component-methods}.md`,
> `inception/units-generation/unit-of-work.md`,
> `inception/requirements-analysis/requirements.md`,
> `inception/refined-mockups/mockups.md`。
> テスト戦略: **Minimal**（`aidlc-state.md` / `team.md`のTesting
> Postureに準拠） — ユニットテストのみ、要件ごとに約1テスト、加えて
> コンポーネントごとのハッピーパスの下限。

`unit-of-work.md`により内部ビルド順序が固定: `WorkflowRunRepository`
（ストレージ） → `Collector` / `Reporter`（互いに独立） →
`CliRunner`（結合ポイント、両方に依存）。

- [x] **ステップ1: プロジェクト構成とツール整備**
  - `package.json`（名前 `ghworkflow`、TypeScript/Node、binエントリ）、`tsconfig.json`、
    `biome.json`（lint+format、`team.md`のCode Styleに準拠）、`.env.example`
    （`GITHUB_TOKEN`の記載のみで実値なし — Forbiddenセクション準拠）
  - 依存関係: `@octokit/rest`、DuckDB Nodeバインディング（`duckdb`または
    `@duckdb/node-api`）、`commander`、`chart.js`、`neverthrow`; 開発依存:
    `typescript`、`@biomejs/biome`、`vitest`、`@types/node`
  - ディレクトリ構成は固定レイヤーをミラーする: `src/collector/`、
    `src/store/`、`src/report/`、`src/cli/`、`src/domain/`（共有型）、
    `tests/collector/`、`tests/store/`、`tests/report/`が`src/`を
    ミラーする（`team.md`に準拠）

- [x] **ステップ2: ドメイン型（`src/domain/`）**
  - `WorkflowRun`、`JobTiming`、`StepTiming`、`RepoRef`（`domain-entities.md`
    に準拠し`workflowName`を追加拡張）
  - エラーユニオン: `CollectError`（`AuthError | RetryExhaustedError |
    UsageError | StorageError`）、`EmptyStoreError`、`HtmlWriteError`、
    `JsonWriteError`、`StorageError`
  - 集計ビュー型: `DailyDurationPoint`、`ConclusionBreakdown`、
    `ReRunFrequency`、`TriggerBreakdown`
  - トレース: FR1.4、domain-entities.md（全セクション）

- [x] **ステップ3: ストレージ層 — `WorkflowRunRepository`（`src/store/`）**
  - 組み込みDuckDB Nodeバインディング; `workflow_runs`のスキーマ（+ネストした
    job/stepのタイミング、FR2.1/FR2.2に準拠）で`id`を安定した識別子とする
  - `findExistingRunIds(repo): Promise<Result<Set<number>, StorageError>>`
  - `saveRuns(runs): Promise<Result<void, StorageError>>` — 呼び出し1回に
    つき単一トランザクション（BR5）、upsertロジックは不要（BR6）
  - `queryRunsByRepo(repo): Promise<Result<WorkflowRun[], StorageError>>`
    — 最新順、空配列も有効な非エラー結果（FR2.3）
  - `team.md`のエラーハンドリング方針に沿ってディスクフル/権限/スキーマ
    不一致エラーを個別に表面化
  - トレース: FR2.1–FR2.3、BR1、BR5、BR6、BR17（リポジトリ側）

- [x] **ステップ4: ストレージ層テスト（`tests/store/`）**
  - `team.md`の統合スタイルのストレージテスト方針に沿って実際の組み込み
    DuckDB（一時ファイルまたはインメモリ）を使用 — モックなし
  - テスト: 初回収集（既存ID集合が空）、トランザクションによる
    保存+クエリのラウンドトリップ、空ストアに対する`queryRunsByRepo`が
    `Ok([])`を返す、ストレージエラーが`Result`として表面化される
    （例: 不正なパス）
  - トレース: FR2.1–FR2.3（Minimal戦略: 要件ごとに1テスト+ハッピーパス）

- [x] **ステップ5: コレクション層 — `Collector`（`src/collector/`）**
  - `collectRuns(repo, { onProgress }): Promise<Result<CollectSummary, CollectError>>`
  - 呼び出しごとに`GITHUB_TOKEN`/`GH_TOKEN`を1回だけローカル変数に読み込み、
    `@octokit`クライアントのコンストラクタにのみ渡す（security-design.md）
  - ページネーション前に`findExistingRunIds`を呼び出す（BR1）；重複排除
    フィルタ付きのページネーションループ、ページごとに
    `onProgress({page, runningCount})`（BR3）
  - リトライ/バックオフヘルパー（外部ライブラリなしの直接実装、
    tech-stack-decisions.mdに準拠）: 429/一時的エラー → リトライ、基本
    500ms、2倍の乗数、合計4回の試行（初回1回+リトライ3回、
    reliability-requirements.mdに準拠）；401/403/404 → 即座に失敗、
    リトライなし（BR2）
  - `findExistingRunIds`/`saveRuns`からの`StorageError`は`CollectError`の
    `StorageError`バリアントとしてそのまま伝播、リトライなし（BR17）
  - エラーバリアントごとに固定メッセージテンプレート — 生のHTTP
    ボディ/ヘッダーやトークンを一切含めない（security-design.md
    ステップ3–4）
  - `--verbose`/`--debug`の診断出力を`stderr`へ（リトライ試行と待機時間、
    ページごとの生カウント） — 追加的なもので、デフォルトの挙動は
    変更なし（reliability-requirements.md Q6）
  - トレース: FR1.1–FR1.5、NFR2、NFR3、BR1–BR4、BR17、US1、US2、US6

- [x] **ステップ6: コレクション層テスト（`tests/collector/`）**
  - `@octokit`のHTTP境界でのHTTPレベルモック（`nock`またはMSWスタイル）
    — ライブAPI呼び出しなし、手作りのoctokitクライアントスタブなし
    （`team.md`のTesting Posture）
  - テストフィクスチャは明らかに偽のトークンを使用（`ghp_xxx_fake`）
  - テスト: 重複排除により既収集済みIDをスキップ、複数ページにわたる
    ページネーションの完了、429でリトライ後成功、401/403/404での
    即時失敗（リトライは試行されない）、トークンがスローされる/
    返されるいかなるエラーメッセージにも出現しないこと、収集中の
    ストレージ障害が`StorageError`として伝播すること
  - トレース: FR1.5、NFR2、NFR3、BR2、BR4、BR17（Minimal戦略: 要件ごとに
    1テスト+ハッピーパス）

- [x] **ステップ7: レポーティング層 — `Reporter`（`src/report/`）**
  - `generateReports(repo): Promise<Result<ReportOutcome, EmptyStoreError | UsageError>>`
  - 集計計算前の空ストアゲート（BR7）
  - 4つの独立した集計計算: 所要時間トレンド（`date`+`workflowName`で
    グルーピング、`durationMs`の平均、BR13）、結論の内訳（3つの独立
    バケット、バケットごとに0%はN/Aとしない、BR8/BR10）、再実行頻度
    （影響を受けた実行の割合、BR11）、トリガーの内訳（閉じた4バケット
    集合、マッチしないものは`other`、BR12）
  - 独立したHTML書き出し（chart.jsダッシュボードグリッド: 2x2の
    メトリクスチャートグリッド+実行テーブル、`mockups.md` Screen 3に
    準拠）とJSON書き出し（`runs`/`summary`/`generatedAt`形式、
    `mockups.md` Screen 4に準拠） — `ReportOutcome`内でそれぞれ独立した
    `Result`（BR9）
  - 決定論的な出力: 安定した行順序、固定の浮動小数点フォーマット、
    実行間で変動するのは`generatedAt`のみ（BR14）
  - このレイヤーにGitHub APIのインポートなし（FR2.3、コンポーネント境界）
  - トレース: FR3.1–FR3.5、BR7–BR14、US3、US4

- [x] **ステップ8: レポーティング層テスト（`tests/report/`）**
  - `generatedAt`と行順序を比較前に正規化したスナップショット/
    ゴールデンファイルテスト（`team.md`のレポーティングテスト戦略）
  - テスト: 空ストア → `EmptyStoreError`、全失敗/全キャンセル →
    0%/0%/100%（ゼロ除算なし）、ハッピーパスでHTML+JSONの両方が
    書き出される、一方のフォーマットの書き出し失敗が他方の`Result`を
    スキップさせない
  - トレース: FR3.1–FR3.5、BR7–BR10、BR14（Minimal戦略: 要件ごとに
    1テスト+ハッピーパス）

- [x] **ステップ9: CLI層 — `CliRunner`（`src/cli/`）**
  - `commander`を使った`run(argv): Promise<ExitCode>`; `collect`/`report`
    サブコマンド、`--repo <owner/repo>`必須、`--verbose`/`--debug`は
    任意フラグ
  - ディスパッチ前の失敗による引数検証 → usage `ExitCode`（BR15）
  - `handleCollect`: `Collector`の`Result`を`ExitCode`にアンラップし、
    成功時に`Collected N runs. Wrote to <dbPath>`を表示（`mockups.md`
    Screen 1に準拠）、`onProgress`から単一の上書き型プログレス行を
    描画
  - `handleReport`: `outcome.html`/`outcome.json`をそれぞれ独立に検査し、
    各パス/エラーを表示、どちらかが`Err`ならreport-error `ExitCode`
    （BR16）、それ以外はハッピーパスの2行出力（`mockups.md` Screen 2
    に準拠）
  - `Result`がプロセスの`ExitCode`にアンラップされる唯一の場所
    （`project.md`のneverthrow規約）
  - どの終了パスでも`GITHUB_TOKEN`をログ出力しない
  - トレース: FR4.1、FR4.2、BR15、BR16、US5、US6 AC2

- [x] **ステップ10: CLI層テスト（`tests/cli/`）**
  - テスト: `--repo`欠如 → Collector/Reporter呼び出し前にusage終了コード、
    `collect`のハッピーパス終了コード+出力形式、`report`のハッピーパス
    終了コード+出力形式、部分的なレポート失敗（HTML成功/JSON失敗）でも
    report-errorコードで終了する（BR16）
  - トレース: FR4.1、FR4.2、BR15、BR16（Minimal戦略: 要件ごとに1テスト+
    ハッピーパス）

- [x] **ステップ11: テスト設定**
  - `vitest.config.ts`（または同等物）で4つのテストディレクトリを配線、
    カバレッジレポート（情報提供のみ — `team.md`によりworkshopスコープ
    では80%の下限なし）

- [x] **ステップ12: ドキュメント**
  - `README.md`: インストール（NFR5/C4に準拠しクローン+ビルド+ローカル
    実行のみ、公開パイプラインなし）、`GITHUB_TOKEN`のセットアップ、
    `collect`/`report`の使用例、出力ファイルの場所
  - 自明でない公開メソッドシグネチャにインラインJSDoc

## ストーリーからコードステップへのトレーサビリティ

| ユーザーストーリー | 計画ステップ |
|---|---|
| US1（ワークフロー実行データの収集） | 3, 5, 9 |
| US2（耐障害性のある収集） | 5, 6 |
| US3（HTMLレポート） | 7, 8, 9 |
| US4（JSONレポート） | 7, 8, 9 |
| US5（予測可能なCLI） | 9, 10 |
| US6（認証情報の取り扱い） | 5, 6, 9 |

## メモ

- このユニットには`infrastructure-design`の成果物は存在しない（想定通り
  — ローカル専用CLIであり、`unit-of-work.md`によりクラウドインフラなし）；
  デプロイ成果物のステップ（Dockerfile/IaC）は含まれない。
- リトライ/バックオフは`Collector`内の小さな直接実装ヘルパーとして
  実装 — 外部リトライライブラリなし（tech-stack-decisions.md）。
- アプリケーションコードはワークスペースルート（`src/`、`tests/`）に
  配置し、`aidlc/`レコードディレクトリの下には置かない。
