# パフォーマンス要件 — Unit: cli-analyzer

> ソース: `nfr-requirements-questions.md` Q2 (= A)。
> `inception/requirements-analysis/requirements.md` (NFR1)、
> `construction/cli-analyzer/functional-design/business-logic-model.md` を参照。

## 立場: 明確なパフォーマンス目標なし

Q2に基づき、このステージでは`collect`や`report`に対する定量的な
レイテンシ/スループット目標を設定しない。根拠: `requirements.md`のNFR1は
すでにこのツールを、個人/小規模チーム利用で数百から数千件の実行という
規模に限定しており、手動でオンデマンドに起動される（C2） — 負荷を受ける
実行中のサービスではない。この規模では、正確性と完全性
（ページネーションの完全性、BR3；トランザクショナルな書き込み、BR5）の方が
速度より重要である。

これは見落としではなく、意図的な先送りである: 実運用で実際の
パフォーマンス問題が観測された場合（例: `report`が数千件規模のストアに
対して明らかに遅くなる場合）、その時点でデータに基づかない推測的な目標を
今設定するのではなく、具体的で測定された要件として扱う。

## 確定していること（上流からの再掲、トレーサビリティのため）

- NFR1（`requirements.md`）: 規模目標はリポジトリあたり数百から数千件の
  ワークフロー実行。
- BR3（`business-rules.md`）: ページネーションは完全に完了しなければ
  ならない — どれだけ時間がかかろうと、途中での暗黙の停止はない。
- BR13（`business-rules.md`）: ワークフロー名ごとの所要時間トレンド集計
  （`DailyDurationPoint[]`）はローリングウィンドウなしで全履歴に対して
  計算される（`functional-design-questions.md`のQ1） — これは
  パフォーマンス上の選択ではなく正確性/スコープ上の選択であり、
  このステージの「明確な目標なし」という立場に影響されない。

## この深度ではベンチマークスイートは不要

workshopスコープのMinimal test strategyと整合し、このステージでは
専用のパフォーマンス/負荷テストを追加しない。`build-and-test`は
機能的な正確性を検証するものであり、スループットではない。
