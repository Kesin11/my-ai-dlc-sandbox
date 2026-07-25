# Practices Discovery — Interview Questions

Project: GitHub Actions ワークフロー実行データ収集・分析 CLI ツール(DuckDB保存、HTML/JSONレポート生成)
Scope: workshop (Standard depth, Minimal test strategy, skeleton: on)

Answer using the `[Answer]:` tags below. Every question ends with an
"Other" escape option.

---

## Q1. 実装言語・技術スタック

開発者エージェントのレビューで、リポジトリ内に `@duckdb`, `@octokit`,
`commander`, `chart.js` 系のパッケージ痕跡があるとの指摘がありました
(このプロジェクト固有の決定ではなく既存の残留物の可能性ありとの前提)。
どの言語・スタックで実装しますか?

A. TypeScript / Node.js (`@octokit` + DuckDB Node binding + `commander` CLI + `chart.js` レポート)
B. Python (PyGithub + duckdb Python binding + Click/Typer CLI)
C. Go (go-github + duckdb Go binding)
D. まだ未定 — この場では決めず後続ステージ(Application Design等)で決定
X. Other (please specify)

[Answer]: A (TypeScript/Node.js)

---

## Q2. Way of Working (ブランチ運用)

org.md のデフォルトは「トランクベース開発、短命フィーチャーブランチ、
Bolt単位でsquash-merge」です。このプロジェクトでもこの方針を踏襲しますか?

A. はい、org.md のデフォルト(トランクベース + squash-merge)をそのまま採用
B. いいえ、別の運用にしたい(具体的に記載してください)
X. Other (please specify)

[Answer]: A

---

## Q3. Walking Skeleton(最初のBolt)

workshop スコープは `skeleton: on` がデフォルトです。最初のBoltを
「歩くスケルトン」(GitHub API取得→DuckDB保存→最小レポート出力の
エンドツーエンド疎通確認)として、必ずゲート承認ありで実行する運用で
よいですか?

A. はい、org.md/scope の "on" 方針どおり、最初のBoltは歩くスケルトンとして実行
B. いいえ、スケルトンは不要 — 最初のBoltも通常のBolt扱いにする
X. Other (please specify)

[Answer]: A

---

## Q4. テスト方針(GitHub APIのモック戦略)

QAエージェントのレビューで、GitHub API呼び出し・DuckDB書き込み・レポート
生成それぞれで異なるテスト戦略が必要との指摘がありました
(API: HTTPモック/VCR、DuckDB: 実DBでの統合テスト、レポート: 非決定性
[タイムスタンプ等]を吸収したスナップショットテスト)。
Minimal テスト戦略(要件ごとに1件+コンポーネントごとにhappy-path最低1件、
ユニットテストのみ)の上で、この方針でよいですか?

A. はい、この3層別テスト方針(APIはモック、DuckDBは実DB、レポートは
   非決定性を吸収したスナップショット)で進める
B. もっとシンプルに、全てモックで統一したい
C. 実際のGitHub APIを使った統合テストも別途用意したい(CIでは実行せず
   手動実行用)
X. Other (please specify)

[Answer]: A

---

## Q5. Deployment(配布方法)

org.md の Deployment はステージング/本番環境へのデプロイを前提としていますが、
このプロジェクトはCLIツールのため、従来型のデプロイは当てはまりません。
どのように配布しますか?

A. パッケージレジストリへの publish(npm / PyPI 等、選択した言語に対応)
   をトランクへのマージ後、タグ付けで実行
B. GitHub Releases へのバイナリ/パッケージ添付のみ(レジストリ公開はしない)
C. 配布は当面考えず、ローカル/社内利用のみ(README記載のインストール手順のみ)
X. Other (please specify)

[Answer]: C

---

## Q6. Code Style(Lint/Formatter)

org.md のデフォルトはプロジェクトのリンター設定に従うという方針です。
Q1で選んだ言語に対して、以下のツールセットで問題ないですか?

A. TypeScript/Node.js: ESLint + Prettier
B. Python: Ruff + Black
C. Go: golangci-lint + gofmt
D. 上記以外/未定(Q1の回答に応じて後で決める)
X. Other (please specify): Biome (TypeScript/Node.js向け、ESLint+Prettierの代わりに採用)

[Answer]: X (Biome)

---

## Q7. Mandated(必須)ルールの採択

devsecopsエージェントのレビューで、以下2点を明確な必須ルール(Mandated)
として discovered-rules.md / project.md に記載することが推奨されました。
どれを採択しますか?(複数選択可)

A. GitHub トークン(PAT)は環境変数または `gh auth` 等の既存の認証情報からのみ
   取得し、コード内にハードコードしない(ALWAYS)
B. 依存関係の脆弱性スキャンを有効化する(Dependabot alerts、または選択した
   言語のエコシステムに応じた `npm audit` / `pip-audit` / `govulncheck`)
C. 上記どちらも不要
X. Other (please specify)

[Answer]: A, B

---

## Q8. CI品質ゲート

QA/devsecops双方から、workshopスコープ(Minimalテスト戦略)であっても
最低限のCIゲート(lint + build + test green + secret scan)は設けるべき
との指摘がありました。この方針でよいですか?

A. はい、lint + build + テストグリーン + シークレットスキャンの
   軽量CIゲートを設ける(DAST/SAST/ペネトレーションテスト等の重い
   セキュリティチェックは行わない)
B. もっと軽くしたい(テストグリーンのみ)
C. もっと厳格にしたい(SAST等も追加)
X. Other (please specify)

[Answer]: A

---

## Consolidated Summary Confirmation

prompt: "Does this all look correct before I generate the artifact?"
options:
  - Looks correct: Generate the artifact from these answers
  - Request changes: Revise one or more answers before generation

[Answer]: Looks correct
