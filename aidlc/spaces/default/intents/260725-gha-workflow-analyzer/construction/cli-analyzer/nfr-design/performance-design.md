# パフォーマンス設計 — Unit: cli-analyzer

> ソース: `nfr-design-questions.md`。
> `nfr-requirements/performance-requirements.md`、
> `functional-design/business-logic-model.md` を参照。

## 立場: 専用のパフォーマンス設計なし

`performance-requirements.md`は明確なレイテンシ/スループット目標を
設定しなかった（Q2 = A）。それと整合し、このステージではキャッシュ層、
コネクションプーリング、非同期バッチ処理、CDN/遅延読み込みパターンを
一切導入しない — これらはいずれも、サーバーコンポーネントを持たない
ローカルのオンデマンド・単発起動のCLIプロセスには当てはまらない。

## 既存のもの（トレーサビリティのため再掲、新規設計ではない）

- **ページネーション（BR3）:** `Collector`は`business-logic-model.md`の
  Workflow 1に従い、GitHub APIのページを`await`により逐次処理する —
  並列ページ取得の最適化は導入しない。NFR1の規模（数百から数千件の
  実行）では、単一のレート制限付きAPIに対する並行ページネーションの
  複雑さを追加するだけの正当性がないためである。
- **集計計算（business-logic-model.mdのWorkflow 2、ステップ3a〜3d）:**
  4つのレポート集計は、`queryRunsByRepo`が返す`WorkflowRun[]`配列に対して
  `report`呼び出しごとに1回計算される — 段階的/ストリーミング集計は行わない。
  NFR1の規模では、データセット全体がメモリに十分収まるためである。
- **DuckDB:** 組み込みのファイルバックエンジンとして使用する
  （クライアント・サーバー間の往復なし） — これ自体がパフォーマンス面で
  有利な選択であり、`practices-discovery`/`team.md`の元々のスタック決定に
  遡ることができ、`nfr-requirements/tech-stack-decisions.md`で再掲
  （再決定ではない）されている。ここでの新規決定ではない。

## 明示的に先送りしたもの

実運用で実際のパフォーマンス問題が観測された場合（例:
`report`が数万件の実行に対して遅くなる）、キャッシュ/インデックス/
ストリーミング設計を導入する前に、将来のrequirements-analysisの回で
具体的な目標を設定すべきである — このステージでは現時点でその設計を
推測しない。
