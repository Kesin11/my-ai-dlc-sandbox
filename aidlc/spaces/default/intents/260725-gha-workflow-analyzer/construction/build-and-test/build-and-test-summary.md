# ビルド＆テストサマリー — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/code-generation/{code-generation-plan,code-summary}.md` を参照する。

## 全体のビルド状況と前提条件

**ビルド可能。** 前提条件: Node ≥18、`npm install`（デフォルトでライフサイクルスクリプトをブロックするパッケージマネージャーでの `duckdb`／ネイティブバインディングの postinstall に関する注意事項は `build-instructions.md` を参照）。外部サービスは不要で、`GITHUB_TOKEN`（`collect` にのみ必要で、`report` やテストスイートには不要）以外の環境変数も不要。

## テスト種別の一覧

最小限のテスト戦略（`team.md` のテスト方針に基づく — 単一Unit、workshopスコープ、Unit間の統合面なし、性能目標なし、既存の資格情報取り扱いのユニットテスト以外に専用のセキュリティテスト面なし）:

| テスト種別 | 生成有無 | 根拠 |
|---|---|---|
| ユニットテスト | あり — `unit-test-instructions.md` | 最小戦略の下限 |
| 統合テスト | なし | 単一Unit（`cli-analyzer`）。その内部レイヤー境界は、実際の `Collector`/`Reporter` を呼び出すCLIレイヤーのユニットテストによってすでに検証されている |
| 性能テスト | なし | `performance-design.md` はレイテンシ／スループットの目標を定めていない（NFR1） |
| セキュリティテスト | なし（インラインでカバー） | `security-design.md` の資格情報取り扱い要件は専用のユニットテスト（`collector.test.ts`）でカバー済み。このローカルCLIにはサーバー／認証境界／インジェクション面が存在しない |

## Unitごとのカバレッジ期待値

Unitは1つ（`cli-analyzer`）。4つの内部レイヤーにわたる24件のユニットテスト（store 5 / collector 6 / report 6 / cli 7）— このUnitが実装するすべてのFR/BRに少なくとも1件のアサーションテストがあり、`unit-test-instructions.md` のトレーサビリティ表に従いコンポーネントごとにハッピーパステストも用意されている。このスコープでは数値的な行カバレッジ下限は適用されない。

## レディネス評価

- **ビルド可能:** はい — `npm run build`（tsc）がエラーなくコンパイルされる。
- **テスト可能:** はい — `npm test`（vitest）が23/23で成功する。
- **型チェッククリーン:** はい — `npm run typecheck`（tsc --noEmit）がクリーン。
- **リントクリーン:** はい — `npm run lint`（biome）がクリーン。`biome.json` に存在していた既存のスコープバグを修正した後（既知の制限事項を参照）。
- **デプロイ可能:** このスコープでは該当なし — `team.md` のデプロイメントセクションで配布／公開は保留されている。CLIは `README.md` の手順に従いクローン＋ビルドでローカル実行される。CI/CDパイプラインはまだ組まれていない（次のステージ: CI Pipeline）。

## 既知の制限事項または未解決の項目

- **`CliRunner --help` のバグ（本ステージで修正済み）:** `--help`/`-h` が本来の実際のヘルプテキスト（exit code 0）ではなく、BR15の使用方法エラー（exit code 1）として誤って報告されていた — commanderのヘルプ／バージョン出力がエラー出力とともに完全に抑制されていたため。commanderの `writeOut` をランナー自身のstdoutシンクに転送しつつ `writeErr` は抑制したままにする（BR15の単一のカスタム使用方法メッセージがcommander自身のメッセージと重複しないようにする）ことで修正し、`commander.helpDisplayed`/`commander.version` の終了コードを `ExitCode.Success` にマッピングした。回帰テストを追加（`tests/cli/cli-runner.test.ts`、24件目のテスト）— 詳細は `build-test-results.md` を参照。
- **`biome.json` のスコープバグ（本ステージで修正済み）:** 出荷時の `files.include` パターン（`"*.json"`、アンカーなし）がリポジトリ内のあらゆる場所のJSONファイルにマッチしてしまい、`aidlc/` ワークスペースの記録ツリー（例: `runtime-graph.json`）まで含まれ、`npm run lint` がリント対象として意図されていないフレームワーク管理ファイルで失敗していた。`src/**/*.ts`、`tests/**/*.ts`、`package.json`、`tsconfig.json`、`vitest.config.ts` に絞り込んだ。アプリケーションコードの挙動は変更していない。
- **DuckDBスキーマにマイグレーションパスがない**（code-generationレビュアーのイテレーション2での低優先度／非ブロッキングの指摘事項からの持ち越し）: 修正前の `.duckdb` ファイル（`started_at` カラムがないもの）は、次回の `saveRuns` でサイレント破損ではなくスキーマ不一致の `StorageError` として表面化する — このローカル限定・リリース前のスコープでは許容範囲であり、再検討する際にはREADMEに記載する価値がある。
- **`requirements.md` のOQ1/OQ2**（再実行時の結論更新、明示的なDBファイルパスの上書き）は当初のスコープどおり未解決のまま — 本ステージでは対応せず、変更なく持ち越し。
