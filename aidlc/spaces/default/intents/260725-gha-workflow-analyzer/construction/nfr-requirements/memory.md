<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> このファイルはステージ実行中にオーケストレーターによって維持される。観察内容はゲート儀式の場で追加すること。直接編集しないこと。

## 解釈
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-07-26T09:00:00Z — レビュアーのイテレーション2での確認に基づき、BR2の「最大3回の試行」とNFR3の「最大3回リトライ」を同一のリトライ3回／合計試行4回のカウントとして解決した。

## 逸脱
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-07-26T09:00:00Z — application-designが `CliRunner` について定めた範囲を超えて、新しい `--verbose`/`--debug` CLIフラグ要件（Q6=B）を追加した — これは既存の `argv` パース内の新しいオプションフラグであり、シグネチャの変更ではない。

## トレードオフ
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->

## 未解決の疑問
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
