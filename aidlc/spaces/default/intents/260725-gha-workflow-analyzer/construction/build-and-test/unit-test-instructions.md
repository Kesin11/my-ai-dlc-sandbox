# ユニットテスト手順 — GitHub Actions Workflow Run Analyzer CLI

> テスト戦略: **最小限**（`aidlc-state.md` / `team.md` のテスト方針に基づく）— ユニットテストのみ、要件駆動（要件あたり約1テスト、コンポーネントごとにハッピーパスの下限）。ソース: `code-generation-plan.md` Step 4/6/8/10、`code-summary.md`。

## テストフレームワークのセットアップ

`vitest`（設定: ワークスペースルートの `vitest.config.ts`）。グローバルなセットアップファイルは不要 — 各テストファイルが自身のフィクスチャ／モックをインラインで管理する。

- **ストレージテスト**（`tests/store/`）: テストごとに一時ファイルのDuckDBに対する実際の組み込みDuckDBを使用（モックなし。`team.md` の統合スタイルのストレージテスト方針に基づく）。
- **コレクターテスト**（`tests/collector/`）: `msw` によるHTTPレベルのモッキングで、`@octokit` クライアントの基盤となるHTTP呼び出しをインターセプトする — octokitクライアント自体の手作りのスタブは決して使わない。
- **レポートテスト**（`tests/report/`）: `generatedAt` および非決定的な順序を比較前に正規化した、golden-file／スナップショットによるアサーション。`team.md` のスナップショットテスト戦略に基づく。
- **CLIテスト**（`tests/cli/`）: `CliRunner.run(argv)` に対する終了コードとstdout/stderrの形状のアサーション。

テストフィクスチャは明らかに偽と分かるトークン（`ghp_xxx_fake`）のみを使用する — `project.md` の禁止事項セクションに従い、本物らしいトークンは決して使わない。

## 実行方法

```bash
npm test                     # vitest run — フルスイート、1回実行
npx vitest run tests/store/  # 1つのレイヤーに絞る
npx vitest --watch           # 開発中のウォッチモード
```

## 期待されるカバレッジ（最小戦略 — 数値的な下限なし）

workshopスコープでは80%行カバレッジの下限は適用されない（`team.md` のテスト方針で明示的に除外されている）。カバレッジは、このUnitが実装するすべてのFR/BRに少なくとも1件のアサーションテストがあり、コンポーネントごとにハッピーパステストがあることとして表現される。現在の実際のカバレッジ（24テスト、すべて成功）:

| レイヤー | ファイル | テスト数 | トレース対象 |
|---|---|---|---|
| ストレージ | `tests/store/workflow-run-repository.test.ts` | 5 | FR2.1–FR2.3、初回収集、トランザクショナルなsave+queryの往復（`startedAt` の永続化を含む）、空ストアの `Ok([])`、ストレージエラーが `Result` として表面化 |
| コレクター | `tests/collector/collector.test.ts` | 6 | FR1.5、NFR2、NFR3、BR2、BR4、BR17 — 重複排除のスキップ、複数ページのページネーション、429でのリトライ後成功、401でのフェイルファスト（リトライなし）、トークンが漏洩しないこと、ストレージ障害が `StorageError` として伝播 |
| レポーター | `tests/report/reporter.test.ts` | 6 | FR3.1–FR3.5、BR7–BR10、BR13、BR14 — 空ストア、成功件数ゼロ／全キャンセルで0%/0%/100%、HTML+JSONの両方が書き込まれる、片方のフォーマットの失敗がもう片方をスキップさせない、複数runにわたるBR13の平均化に関する回帰テスト、Reporterを通したストレージ障害のパス |
| CLI | `tests/cli/cli-runner.test.ts` | 7 | FR4.1、FR4.2、BR15、BR16 — ディスパッチ前の使用方法エラー、`collect`/`report` のハッピーパスの出力＋終了コード、部分的なレポート失敗でもレポートエラーとしてexitする、ストレージエラーの終了コードがレポートエラーと区別される、`--help` が実際のヘルプテキストとともにSuccessでexitする（build-and-testの回帰テスト） |

## テストデータ管理

- ストレージテストはテストごとに新しい一時DuckDBファイルを作成する（`afterEach` でクリーンアップ）— 共有／永続的なテストデータベースは使わない。
- コレクターテストはテストケースごとに `msw` のHTTPハンドラーを登録する（テスト間で共有される可変フィクスチャ状態はない）。
- レポートテストは、テストファイル内にインラインで定義された、小さく固定された `WorkflowRun[]` フィクスチャを使用する — 外部フィクスチャファイルはない。
- `vitest.config.ts` がすでに配線している以上の環境設定は不要。`GITHUB_TOKEN` はテスト中に実際の環境から読み込まれることはない（コレクターテストは偽のトークンを直接注入する）。

## 統合／性能／セキュリティテスト手順 — 生成されず

最小限のテスト戦略に基づき、本ステージではユニットテストのみを生成する。`integration-test-instructions.md`、`performance-test-instructions.md`、`security-test-instructions.md` は意図的に作成しない:

- Unit間の統合面は存在しない（`unit-of-work.md`: この意図には `cli-analyzer` という1つのUnitのみが存在する）— そのUnit内のレイヤー境界は、上記のユニットテストによってすでに検証されている（例: CLIテストは、`CliRunner` が `Collector`/`Reporter` のモックではなく実際のインターフェースを通じて呼び出すことを検証している）。
- `performance-design.md` は専用の性能設計や目標を定めていない（NFR1はレイテンシ／スループットの数値を設定していない）— 検証対象がない。
- `security-design.md` の資格情報取り扱い要件は、すでに専用のユニットテスト（`collector.test.ts`: 「いかなるエラーメッセージにもトークンを含めない」）でカバーされている。ローカルの、サーバーなし、認証境界なしのCLIには、別途のSAST/DAST/認証テスト面は存在しない。
