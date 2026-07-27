# スモークテスト結果 — GitHub Actions Workflow Run Analyzer CLI

> ビルド直後の`dist/cli/index.js`に対して実行(`deployment-log.md`参照)。
> 実際のエンドユーザーによるインストールを模擬するため、リポジトリ外のクリーンな
> ディレクトリ(`/tmp/ghworkflow-smoke`)から呼び出している — TypeScriptの
> ソースに対して直接実行される`npm test`のユニットテストとは異なる。

## テスト1: `--help` — 終了コード0、実際のヘルプテキスト

```
$ node dist/cli/index.js --help
Usage: ghworkflow [options] [command]

Options:
  -h, --help         display help for command

Commands:
  collect [options]
  report [options]
  help [command]     display help for command
$ echo $?
0
```
PASS。`build-and-test`ステージでの`--help`修正が、独立した新規ビルドでも
維持されていることを確認した。

## テスト2: `--repo`未指定での`collect` — usageエラー、終了コード1

```
$ node dist/cli/index.js collect
Error: missing required argument --repo <owner/repo>.
Usage: ghworkflow collect --repo <owner/repo>
$ echo $?
1
```
PASS。`mockups.md`のusageエラー状態と文言まで一致(BR15: Collector/Reporter
呼び出し前に失敗する)。

## テスト3: 空のストアに対する`report` — 終了コード4(reportエラー)

```
$ node dist/cli/index.js report --repo owner/repo
Error: no collected data found for owner/repo. Run `ghworkflow collect --repo owner/repo` first.
$ echo $?
4
```
PASS。`mockups.md`の空ストア状態の文言と一致(FR3.5)。終了コードは
`exit-code.ts`の規約に従い`ReportError`(4)。

## テスト4: 到達不能なAPIエンドポイントに対する`collect` — リトライ後に失敗、終了コード2

```
$ GITHUB_TOKEN=ghp_xxx_fake node dist/cli/index.js collect --repo octo/does-not-exist-xyz
[ghworkflow] page 1: retrying after failure (attempt 1, waiting 500ms)
[ghworkflow] page 1: retrying after failure (attempt 2, waiting 1000ms)
[ghworkflow] page 1: retrying after failure (attempt 3, waiting 2000ms)
Error: GitHub API request failed after repeated retries. Please try again later.
$ echo $?
2
```
PASS — かつ、ユニットテストのモック化されたHTTP層を超えて得られた、本当に
有用なエンドツーエンドのシグナルである。このサンドボックス環境には実際の
GitHub APIへのアウトバウンドネットワークアクセスが存在しないため、すべての
リクエストがトランスポート層で失敗した。リトライループは(`reliability-requirements.md`
の基準500ms・2倍係数の系列に従い)500ms → 1s → 2sという正確な文書化された
遅延で待機した後、固定の合計4回試行の上限で諦め、`RetryExhaustedError` →
`ExitCode.ApiError`(2)を返した。偽トークン(`ghp_xxx_fake`、`project.md`の
Forbiddenセクションの規約に準拠)はいずれの出力行にも一切現れなかった。

## サマリー

| テスト | 期待結果 | 実際の結果 | 判定 |
|---|---|---|---|
| `--help` | ヘルプテキスト、終了コード0 | ヘルプテキスト、終了コード0 | PASS |
| `collect`(`--repo`なし) | usageエラー、終了コード1 | usageエラー、終了コード1 | PASS |
| `report`(空ストア) | 空ストアメッセージ、終了コード4 | 空ストアメッセージ、終了コード4 | PASS |
| `collect`(ネットワーク障害) | 500ms/1s/2sの3回リトライ、終了コード2、トークン漏洩なし | 完全に一致 | PASS |

ビルド済み成果物に対して、`build-and-test`ステージ自体のユニットテスト実行とは
独立に、4/4件のスモークテストが合格した。
