# 技術スタックの決定 — Unit: cli-analyzer

> ソース: `nfr-requirements-questions.md` Q7 (= A)。
> `inception/practices-discovery/team-practices.md`（元々のスタック決定）、
> `inception/requirements-analysis/requirements.md` (C3) を参照。

## 新しいスタック決定なし (Q7 = A)

このステージは、すでに`practices-discovery`/`team-practices.md`
（`requirements.md`のC3）で確定しているスタックに新しい技術を
追加しない。このステージの完全性要件のためにここで再掲し、根拠を添える:

| 技術 | 目的 | 根拠 |
|---|---|---|
| TypeScript / Node.js | 言語/ランタイム | `team-practices.md`のCode Styleセクションで確定 |
| `@octokit` | GitHub Actions APIクライアント | レイヤーミラー構成のソース構造に従い、`Collector`内に完全に隔離 |
| DuckDB Nodeバインディング | ローカル組み込みストレージ | インメモリ/ファイルバックエンドで高速に起動でき、サーバープロセス不要。このツールのローカル専用デプロイモデルと一致 |
| `commander` | CLI引数パース | 標準的でよくサポートされたNode CLIフレームワーク |
| `chart.js` | HTMLレポートのチャート描画 | `team-practices.md`で確定。サーバーサイドレンダリング不要 — 静的HTML出力 |
| Biome | Lint + フォーマット | `team-practices.md`で確定。ESLint+Prettierを置き換える |
| `neverthrow` | `Result<T, E>`によるエラー伝播 | `project.md`のCode Style項目（ADR-002）で確定 |

## リトライ/バックオフ: 新規依存関係なし (Q7 = A、Q1と整合)

`reliability-requirements.md`で確定したリトライ/バックオフのシーケンス
（基準500ms、倍率2倍、上限8秒、3回リトライ）は、`Collector`内の
小さな直接的なヘルパー関数として実装される — 外部のリトライ/バックオフ
ライブラリは依存関係として追加しない。これにより、workshopスコープの
ツールにおける依存関係サーフェスを最小限に保つ。リトライロジック自体は
数行にすぎず（遅延を計算し、`setTimeout`/`sleep`し、リトライする）、
一度限りの用途のためにそれ自体のリトライポリシー抽象化を学習・設定する
必要のあるライブラリを導入することを避けられる。

## `--verbose`/`--debug`フラグ: 新規依存関係なし

新しいCLIフラグ（`reliability-requirements.md`、Q6）は、`commander`の
既存のフラグパース機能を用いて実装される — 新しいロギングライブラリ
（例: `pino`、`winston`）は導入しない。診断出力は`console.error`経由で
`process.stderr`に直接書き込まれ、このツールの「構造化ログなし」という
立場（Q6のスコープ — このフラグは新しいロギングサブシステムではなく、
既存のターミナル出力により多くの詳細を追加するもの）と整合している。
