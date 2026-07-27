<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> このファイルはステージ実行中にオーケストレーターによって維持される。観察内容はゲート儀式の場で追加すること。直接編集しないこと。

## 解釈
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## 逸脱
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-07-25T15:20:00Z — Unit cli-analyzer: `WorkflowRun` に新しいフィールド `workflowName: string`（Q1）を追加し、`CollectError` に新しい `StorageError` バリアント（レビュアーのイテレーション1での指摘事項）を追加した。これらはapplication-designの `component-methods.md` が定めた範囲を超えるものである。いずれも型の形状のみの追加であり、メソッドシグネチャの変更はない。

## トレードオフ
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## 未解決の疑問
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
