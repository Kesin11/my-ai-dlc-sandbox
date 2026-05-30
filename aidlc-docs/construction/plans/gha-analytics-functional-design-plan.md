# Functional Design 計画 — gha-analytics

## 生成ステップ（チェックリスト）
- [x] domain-entities.md の生成（DuckDBスキーマ・TypeScript型定義）
- [x] business-logic-model.md の生成（集計アルゴリズム・データフロー）
- [x] business-rules.md の生成（バリデーション・制約・エッジケース）

---

## ビジネスロジック確認のための質問

以下の質問にお答えください。`[Answer]:` タグの後に選択肢の文字または自由記述を入力してください。
完了したら **「完了」** とお知らせください。

---

## Question 1: p95・中央値の算出場所
実行時間の中央値・p95はどこで計算しますか？

A) DuckDB SQL で計算する（`PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration)`）— DBに任せてTypeScriptはシンプルになる
B) TypeScriptの `AggregationEngine` で計算する — SQLに依存せずテストしやすい
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 2: 日付集計のタイムゾーン
「日ごと」の集計はどのタイムゾーン基準にしますか？

A) UTC（GitHub APIが返すタイムスタンプそのまま）
B) JST（Asia/Tokyo）固定
C) 実行環境のローカルタイムゾーン（`TZ` 環境変数等）
X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

## Question 3: 重複データの扱い（upsert）
同じワークフロー実行（Run ID）を二度 fetch した場合の動作は？

A) 既存レコードを無視してスキップ（INSERT OR IGNORE）
B) 既存レコードを最新データで上書き（INSERT OR REPLACE）
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: B

---

## Question 4: デフォルトのレポート期間
`gha-report report` をオプションなしで実行したときの集計期間は？

A) 直近30日
B) 直近7日
C) 全データ（取得済み全期間）
D) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: 3日

---

## Question 5: DuckDBファイルのデフォルトパス
`--db` オプションを省略した場合のDBファイルの置き場所は？

A) カレントディレクトリ（`./gha-analytics.db`）
B) ホームディレクトリ（`~/.gha-analytics/data.db`）
C) XDG準拠（`~/.local/share/gha-analytics/data.db`）
D) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 6: Agent Skillsのフォーマット
リポジトリに同梱するAIエージェント用スキルはどのフォーマットで提供しますか？

A) Claude Code スキル形式（`.claude/skills/` に `.md` ファイルを配置）
B) GitHub Copilot Extensions 形式
C) 複数フォーマットに対応する
D) ツール側の仕様を調べて提案してほしい
X) Other (please describe after [Answer]: tag below)

[Answer]: A
