# NFR Design 計画 — gha-analytics

## 生成ステップ（チェックリスト）
- [x] nfr-design-patterns.md の生成
- [x] logical-components.md の生成

## NFRカテゴリ評価
| カテゴリ | 適用 | 根拠 |
|---|---|---|
| Resilience（耐障害性） | 適用 | GitHub APIレート制限の自動待機リトライ |
| Scalability（スケーラビリティ） | N/A | ローカルCLI・単一ユーザー |
| Performance（パフォーマンス） | 適用（軽量） | paginate.iterator()・DuckDBバッチinsert |
| Security（セキュリティ） | 適用（最小限） | GITHUB_TOKEN環境変数管理 |
| Logical Components | 最小限 | キュー・キャッシュ・CB不要 |

---

## 確認事項

完了したら **「完了」** とお知らせください。

---

## Question 1: レート制限リトライの実装方式
GitHub APIのレート制限対応はどちらで実装しますか？

A) `@octokit/plugin-retry` を使う — Octokitの公式プラグイン。レート制限・5xx エラーを自動リトライ。設定がシンプル
B) カスタム実装 — `X-RateLimit-Reset` ヘッダーを読み取り、残り時間表示付きで自前で待機処理を書く
C) 提案に任せる
X) Other (please describe after [Answer]: tag below)

[Answer]: A
