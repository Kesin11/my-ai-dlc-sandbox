# NFR検証マトリクス — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-requirements/performance-requirements.md`、
> `construction/cli-analyzer/nfr-requirements/scalability-requirements.md`、
> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/scalability-design.md`、
> `operation/observability-setup/dashboards.md` を参照する。

## 目標 vs. 実績

| NFR | 目標 | 実績 | ステータス |
|---|---|---|---|
| レイテンシ（collect/report） | 未設定（`performance-requirements.md` Q2 = A） | 未測定（Q1 = A: 負荷テストはスキップ） | N/A — 検証対象となる目標がない |
| スループット | 未設定 | 未測定 | N/A |
| スケーラビリティ / キャパシティ閾値 | 未設定（`scalability-requirements.md`/`scalability-design.md`: 該当なし） | 未測定 | N/A — スケーリング設計自体が存在しない |
| オートスケーリング挙動 | 未設定 | 未測定（Q3 = A） | N/A — スケール対象のコンピュートレイヤーがない |
| ページネーション下での正しさ（BR3） | 完全な完了、早期停止なし | `build-and-test`/`deployment-execution`で機能的に検証済み（本ステージではない） | 別途カバー済み、このマトリクスの対象外 |

## すべてのパフォーマンス/スケーラビリティ行がN/Aである理由

このプロジェクトのNFR設計は、定量的なパフォーマンスまたはスケーラビリティ
目標の設定を意図的に先送りしている（`performance-requirements.md`の
「意図的な先送りであり、見落としではない」および`scalability-design.md`の
「該当なし」という立場を参照）。検証マトリクスの目的は、測定された実績値
を固定された目標と比較することである。上流のどこにも目標が固定されて
いない以上、このマトリクスにおけるパフォーマンス/スケーラビリティの
すべての行は必然的に合格/不合格ではなくN/Aとなる。これはこのプロジェクト
のスコープにおいて正しく誠実な結果であり、このステージの実行における
不備ではない。

## 見直しトリガー

将来の要件分析パスが具体的なパフォーマンスまたはスケーラビリティ目標を
設定した場合、その時点で実際の測定データに基づいてこのマトリクスを再生成
すべきである。
