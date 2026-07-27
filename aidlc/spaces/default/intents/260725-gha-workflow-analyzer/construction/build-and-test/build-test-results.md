# ビルド＆テスト結果 — GitHub Actions Workflow Run Analyzer CLI

> `build-instructions.md` および `unit-test-instructions.md` に従い、ワークスペースルートに対して実行した。すべてのコマンドはクリーンな状態から実行した
> （事前の `dist/` は前提としていない）。

## ビルド状況: 成功

```
$ npm run build
> ghworkflow@0.1.0 build
> tsc -p tsconfig.json
```
出力なし — クリーンなコンパイル、エラーなし。

## 型チェック状況: 成功

```
$ npm run typecheck
> ghworkflow@0.1.0 typecheck
> tsc --noEmit
```
出力なし — クリーン、型エラーなし。

## リント状況: 成功（本ステージで1件の修正を適用後）

初回の `npm run lint` 実行は、`aidlc/spaces/default/intents/.../runtime-graph.json` などのフレームワーク管理JSON配下のファイルに対する5件のエラー（アプリケーションコードではない）で失敗した。根本原因: `biome.json` の `files.include` に素の `"*.json"` エントリがあり、これはBiomeのglob仕様ではワークスペースルートだけでなく任意の深さでマッチしてしまう。`include` を `src/**/*.ts`、`tests/**/*.ts`、`package.json`、`tsconfig.json`、`vitest.config.ts` に絞り込んで修正した。また、`package.json`（`trustedDependencies` 配列をBiomeのフォーマッタに従い1行にまとめた）に対してフォーマット修正（`npm run format`）も1件適用した。両方の修正後の再実行:

```
$ npm run lint
> ghworkflow@0.1.0 lint
> biome check .

Checked 19 files in 17ms. No fixes applied.
```
クリーン。

## ユニットテスト結果: 24/24 成功

```
$ npm test
> ghworkflow@0.1.0 test
> vitest run

 RUN  v2.1.9

 ✓ tests/store/workflow-run-repository.test.ts (5 tests)
 ✓ tests/collector/collector.test.ts (6 tests)
 ✓ tests/report/reporter.test.ts (6 tests)
 ✓ tests/cli/cli-runner.test.ts (7 tests)

 Test Files  4 passed (4)
      Tests  24 passed (24)
```

| テストファイル | テスト数 | 成功 | 失敗 | スキップ |
|---|---|---|---|---|
| `tests/cli/cli-runner.test.ts` | 7 | 7 | 0 | 0 |
| `tests/report/reporter.test.ts` | 6 | 6 | 0 | 0 |
| `tests/store/workflow-run-repository.test.ts` | 5 | 5 | 0 | 0 |
| `tests/collector/collector.test.ts` | 6 | 6 | 0 | 0 |
| **合計** | **24** | **24** | **0** | **0** |

（本ステージで24件目のテストを追加: `--help` の回帰テスト。詳細は下記「本ステージで発見・修正したバグ」を参照。）

collectorスイート実行中に、想定どおりのstderr出力がいくつか現れる（`--verbose`/`--debug` 機能に基づくリトライの診断出力、および429/401/403のフィクスチャシナリオ向けの `msw` のモックサーバーのリクエストログ）— これらはリトライ／フェイルファストのパスを意図的に検証しているテストによるもので、失敗ではない。reporterスイート実行中に、推移的な依存関係に起因するNodeの非推奨警告（`DEP0169 url.parse()`）が1件表示される。情報提供目的のみで、テスト結果には影響しない。

## 統合／性能／セキュリティテスト結果

該当なし — これらのテスト種別が本ステージ／戦略で生成されなかった理由については `unit-test-instructions.md` の末尾セクションを参照。

## カバレッジレポート

カバレッジツールは実行していない（最小戦略では数値的な下限を設定していない。`team.md` はworkshopスコープにおいて80%行カバレッジ要件がないことを確認している）。カバレッジは `unit-test-instructions.md` のFR/BRトレーサビリティ表を通じて定性的に表現されている。

## ビルド検証（ステップ: 手動スモークテスト）

```
$ node dist/cli/index.js --help
Usage: ghworkflow [options] [command]
...
$ echo $?
0
```
コンパイルされたbinエントリがランタイムのimportエラーなしに読み込まれ、`commander` が両方のサブコマンドを登録することを確認する。

**本ステージで発見・修正したバグ:** code-generationステージの `CliRunner.run()` はcommanderのすべての出力を抑制しており（`configureOutput` の `writeOut`/`writeErr` の両方がno-op）、スローされた `exitOverride` エラーをすべて同一に扱っていた — そのため、`--help`/`-h` は実際のヘルプテキスト（exit code 0）ではなく「missing required argument --repo」の使用方法エラー（exit code 1）を出力していた。これは `mockups.md` のCLI契約からの回帰であり、code-generationレビュアーのテストスイートでは捕捉できなかった（`--help` を検証するテストがなかったため）。`writeOut` を `this.stdout` に転送する（ヘルプ／バージョンテキストが描画されるようにする）一方で `writeErr` は抑制したままにする（BR15の単一のカスタム使用方法エラーメッセージがcommander自身の「error: required option...」テキストによって重複しないようにする）ことで修正し、さらに `commander.helpDisplayed`/`commander.version` のエラーコードを検出して使用方法エラーのパスにフォールスルーする代わりに `ExitCode.Success` を返すようにした。再検証: `node dist/cli/index.js --help` と `node dist/cli/index.js collect --help` はどちらも実際のヘルプテキストを出力しexit 0となる。`node dist/cli/index.js`（引数なし）は依然として単一のBR15使用方法エラーメッセージを出力し、`ExitCode.Usage` でexitする。修正後、テストスイート全体を再実行しクリーン（23/23、上記参照）。
