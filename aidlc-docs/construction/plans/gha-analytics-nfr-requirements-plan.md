# NFR Requirements 計画 — gha-analytics

## 生成ステップ（チェックリスト）
- [x] nfr-requirements.md の生成
- [x] tech-stack-decisions.md の生成

## 既に確定済みの技術スタック
| 項目 | 決定内容 |
|------|----------|
| 言語 | TypeScript |
| ランタイム | Node.js |
| CLIフレームワーク | commander.js |
| GitHub APIクライアント | @octokit/rest（paginate.iterator() 使用） |
| DuckDB バインディング | @duckdb/node-api |
| エラーハンドリング | neverthrow |
| PBTフレームワーク | fast-check |
| パッケージマネージャー | pnpm |
| レポート | HTML（Chart.jsインライン）+ JSON |

---

## 残る判断点についての質問

以下の質問にお答えください。`[Answer]:` タグの後に入力してください。
完了したら **「完了」** とお知らせください。

---

## Question 1: テストランナー
ユニットテスト・PBTを実行するテストランナーはどれにしますか？

A) Vitest — 高速・ESM/TypeScriptネイティブ・fast-check統合が容易
B) Jest — 実績豊富・エコシステムが広い（ts-jest または @swc/jest が必要）
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 2: Node.js 最小バージョン
サポートする最小Node.jsバージョンは？（@duckdb/node-api の対応バージョンに影響）

A) Node.js 20 LTS（現行LTS、@duckdb/node-apiが確実に対応）
B) Node.js 22 LTS（最新LTS）
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: 現行LTSは26です。26を使います

---

## Question 3: GitHub API レート制限への対応
レート制限（403/429）発生時の動作はどうしますか？

A) エラーメッセージとリセット時刻を表示して終了（ユーザーに再実行を促す）
B) 自動でリセット時刻まで待機してリトライ（ツールが自律的に続行する）
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: B
