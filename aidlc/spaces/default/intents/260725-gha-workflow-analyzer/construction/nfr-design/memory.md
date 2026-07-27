<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> このファイルはステージ実行中にオーケストレーターによって維持される。観察内容はゲート儀式の場で追加すること。直接編集しないこと。

## 解釈
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->

## 逸脱
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->

## トレードオフ
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-07-26T10:00:00Z — リトライ／バックオフのためにサーキットブレーカーパターンではなく同期的な withRetry ヘルパーを選択した。単一呼び出し元による逐次実行のCLIでは、サーキットブレーカーの状態管理による共有依存先の保護という利点は得られない。

## 未解決の疑問
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
