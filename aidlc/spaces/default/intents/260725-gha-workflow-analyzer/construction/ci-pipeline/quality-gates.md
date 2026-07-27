# 品質ゲート — GitHub Actions Workflow Run Analyzer CLI

> ソース: `ci-pipeline-questions.md` Q3（= A）。`construction/build-and-test/{build-and-test-summary,build-test-results}.md`
> を参照する（以下の4つのゲートはすべてすでにそこでクリーンに実行済み）。

## マージ前に必要なゲート（Q3 = A）

`org.md` の「リント失敗はPRをブロックする」というデフォルトと、このプロジェクトの最小テスト戦略の下限
（`team.md` のテスト方針）に基づき、4つのゲートが必須である — 4つすべてがいずれかの失敗でブロックし、
アドバイザリのみのものはない:

1. **ビルド** — `npm run build`（`tsc -p tsconfig.json`）。エラーゼロでコンパイルされなければならない。
2. **型チェック** — `npm run typecheck`（`tsc --noEmit`）。型エラーゼロを報告しなければならない。
3. **リント** — `npm run lint`（`biome check .`）。違反ゼロを報告しなければならない。（`biome.json` の
   `files.include` は `build-and-test` ステージで `src/**/*.ts`、`tests/**/*.ts`、ルートの設定ファイルのみに
   絞り込まれている — このゲートは `aidlc/` ワークスペースの記録ツリーを対象に含めない。）
4. **ユニットテスト** — `npm test`（`vitest run`）。失敗ゼロを報告しなければならない。現在のベースライン:
   24/24成功（store 5 / collector 6 / report 6 / cli 7、`build-test-results.md` による）。

カバレッジ率のゲートは追加しない（Q3で選択肢Bは不採用）— `team.md` のテスト方針はworkshopスコープで
80%行カバレッジの下限を明示的に設定していない。ここで数値ゲートを設けることは、その記録された決定と矛盾する。

## 現時点でのこれらの実行方法（`ci-config.md` によればCIパイプラインはまだない）

変更をマージする前に、以下の4つをすべてローカルで実行する:

```bash
npm run build && npm run typecheck && npm run lint && npm test
```

4つすべてがexit 0でなければならない。これは将来のパイプラインが実行するCIジョブの手動版に相当する —
CIが追加された際の記録済みの意図（GitHub Actions、`aidlc_v2` でトリガー）については `ci-config.md` を参照。

## ゲート順序の根拠

まずビルド（構文／モジュール解決の問題を最も早く捕捉する）、次に型チェック（ビルドの `tsc` 設定が
出力しないファイルでも型エラーを捕捉する）、次にリント（型とは独立してBiomeが検出するスタイル／
正当性のパターン）、最後にテスト（最もコストが高く時間がかかるゲートであり、より安価な静的チェックを
通過した後にのみ実行する価値がある）— この順序により、より早い段階の安価なゲートで失敗する変更に
対して、CI／ローカルの時間を無駄にすることを最小化する。

## トレーサビリティ

ここに記載されたすべてのゲートは、本ステージの直前の `build-and-test` ステージで独立して再実行・検証済み
である — 本ドキュメントは新たな検証パスではなく、*方針*（何を、どの順序で、なぜ通過させなければならないか）
を記録するものである。実際のコマンド出力と成功／失敗の証跡については
`construction/build-and-test/build-test-results.md` を参照。
