# Application Design 計画

## 生成ステップ（チェックリスト）
- [x] components.md の生成
- [x] component-methods.md の生成
- [x] services.md の生成
- [x] component-dependency.md の生成
- [x] application-design.md（統合ドキュメント）の生成

---

## 想定コンポーネント（確認用）

以下のコンポーネント構成を想定しています。質問への回答後に詳細化します。

```
CLI Entry Point
  └─ FetchService       ← GitHub API取得 + DuckDB保存を統括
       ├─ GitHubApiClient     ← GitHub REST API呼び出し
       └─ DuckDbStore         ← DuckDBファイル管理・スキーマ・クエリ

  └─ ReportService      ← 集計 + 出力を統括
       ├─ AggregationEngine   ← 中央値・p95・最大値・成功率の集計
       └─ ReportFormatter     ← テキスト / JSON 出力

  └─ UiLauncher         ← DuckDB UI起動
```

---

## 設計判断のための質問

以下の質問にお答えください。`[Answer]:` タグの後に選択肢の文字を入力してください。
完了したら **「完了」** とお知らせください。

---

## Question 1: CLIフレームワーク
サブコマンド（fetch, report, ui）の実装に使うCLIフレームワークはどれにしますか？

A) commander.js — Node.js CLIの定番。シンプルで軽量
B) yargs — 高機能・ドキュメント豊富
C) oclif — Salesforce製、プラグイン拡張に強い（やや重め）
D) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 2: GitHub APIクライアント
GitHub REST APIの呼び出しにどのライブラリを使いますか？

A) @octokit/rest — GitHub公式クライアント。型安全・レート制限対応が充実
B) @octokit/graphql — GraphQL版（データ取得効率が高いが複雑）
C) node-fetch / axios などの汎用HTTPクライアントで直接実装
D) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 3: DuckDB Node.jsバインディング
DuckDBのNode.jsクライアントはどちらを使いますか？

A) @duckdb/node-api — 新しい公式API（非同期、型安全）
B) duckdb — 旧来のバインディング（同期的、実績あり）
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 4: エラーハンドリングスタイル
エラーの伝播方法はどうしますか？

A) 例外（throw / try-catch）— シンプル、Node.jsの標準的なスタイル
B) Result型（neverthrow 等）— 型レベルでエラーを表現、関数型スタイル
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: B。nerverthrowを使ってください

---

## Question 5: コード構成スタイル
ディレクトリ・コンポーネントの構成はどのスタイルにしますか？

A) レイヤー別（`src/cli/`, `src/services/`, `src/infra/`）— 役割で分類
B) 機能別（`src/fetch/`, `src/report/`, `src/ui/`）— サブコマンド単位で分類
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A
