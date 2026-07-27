# チーム割り当て — GitHub Actions Workflow Run Analyzer CLI

> ソース: `delivery-planning-questions.md` Q5。参照: `bolt-plan.md`。
> `ideation/team-formation` はこの workshop スコープの intent では
> 実行されなかった（ディスク上に成果物が存在しない）ため、このステージ
> は文書化されたフォールバックを適用する: すべての Bolt はデフォルトで
> `aidlc-developer-agent` とする。

## 割り当て

| Bolt | Mob/オーナー | 備考 |
|------|-------------|------|
| 1 — Walking Skeleton | `aidlc-developer-agent`（AI） | 単独の AI Bolt、常にゲートあり |
| 2 — Collection Hardening | `aidlc-developer-agent`（AI） | `Construction Autonomy Mode` に従ってゲートあり |
| 3 — Full Reporting | `aidlc-developer-agent`（AI） | `Construction Autonomy Mode` に従ってゲートあり。最終 Bolt |

これは Program Board ではない — Unit of Work は1つ、チーム（AI のみ）
も1つ、一度に実行する Bolt も1つ（厳密に逐次的、修正済みの Q3 に
従う）である。マッピングすべきクロスチームの調整面は存在しない。
