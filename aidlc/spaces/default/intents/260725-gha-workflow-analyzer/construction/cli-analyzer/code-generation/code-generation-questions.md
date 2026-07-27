# コード生成に関する質問 — Unit: cli-analyzer

## Q1: 計画の承認

コード生成計画（`code-generation-plan.md`）は12ステップをカバーしている:
プロジェクト設定 → ドメイン型 → ストレージ層（+テスト） → コレクション層
（+テスト） → レポーティング層（+テスト） → CLI層（+テスト） → テスト設定 →
ドキュメント、固定の内部ビルド順序に従う
（`WorkflowRunRepository` → `Collector`/`Reporter` → `CliRunner`）。

A) 計画を承認 — コード生成に進む
B) 変更を要求 — 計画を修正する

[回答]: A) 計画を承認
