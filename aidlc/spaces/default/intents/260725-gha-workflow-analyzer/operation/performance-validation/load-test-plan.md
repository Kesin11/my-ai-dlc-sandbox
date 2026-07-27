# 負荷テスト計画 — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-requirements/performance-requirements.md`、
> `construction/cli-analyzer/nfr-requirements/scalability-requirements.md`、
> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/scalability-design.md`、
> `operation/observability-setup/dashboards.md` を参照する。

## 立場: 負荷テストは計画しない（Q1 = A）

`performance-requirements.md`は定量的なレイテンシ/スループット目標を
設定しておらず（そこでのQ2 = A）、`scalability-design.md`はあらゆる
スケーリングアーキテクチャを、単一プロセスでオンデマンドのCLIには適用
不可として却下している。負荷テスト計画は、観測された挙動を目標と照らし
合わせて検証するものである — 目標が定義されていない以上、負荷テストが
検証すべき対象がなく、今この段階で目標をでっち上げることは、上流の意図
的な先送り（「実運用で実際のパフォーマンス問題が観測された場合...将来の
要件分析パスが具体的な目標を設定すべきである」）と矛盾することになる。

## このステージが代わりに行うこと

このステージは、想定される出力を黙って省略するのではなく、この不在を
明示的に文書化する — 対応する「該当なし」の記録については
`load-test-results.md`と`nfr-validation-matrix.md`を参照。
`dashboards.md`のゴールデンシグナル（終了コード、進捗コールバック）が
引き続きこのツールの唯一の可観測性手段であり、新たな負荷テスト計装は
追加されない。

## 見直しトリガー

`performance-requirements.md`自身の先送りより: `report`または`collect`
が実運用で大規模データセットに対して遅いと観測された場合、将来の
`requirements-analysis`パスが具体的な目標を設定し、そのときになって
初めて負荷テスト計画に意味が生まれる。
