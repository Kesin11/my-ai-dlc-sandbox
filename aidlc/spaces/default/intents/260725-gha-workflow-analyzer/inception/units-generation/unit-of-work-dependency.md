# Unit of Work Dependency — GitHub Actions Workflow Run Analyzer CLI

> Source: `unit-of-work.md`, `units-generation-questions.md`. Consumes
> `inception/application-design/component-dependency.md`.

## ユニット間の依存関係DAG

Unit of Workは（Q1/Q3で確定した決定に従い）ちょうど**1つ**だけ存在する
（`cli-analyzer`）。ノードが1つのDAGにはエッジが存在しない ― これは分析
の抜け漏れではなく、このスコープにとって正しい、（自明に）循環のない
トポロジーである。統合すべき2つ目のユニットが存在しないため、ユニット
間の統合ポイントも存在しない。

```yaml
units:
  - name: cli-analyzer
    kind: service
    depends_on: []
```

## 統合ポイント

ユニットレベルでは該当なし。`component-dependency.md`の依存関係マトリクス
（CliRunner → Collector/Reporter → WorkflowRunRepository → DuckDB）は、
`cli-analyzer`ユニット内部の**内部**コンポーネント契約としては完全に有効
なまま残る。ただし、Units Generationはユニット間のトポロジーを文書化する
ものであり、ユニットは1つしか存在しないため、ここでは再掲しない。

## 並行開発の可能性

ユニットレベルでは該当なし ― 単一のユニットには並行開発の対象となる
兄弟ユニットが存在しない。（内部のコンポーネントレベルの並行性 ―
たとえば`Collector`と`Reporter`は、`WorkflowRunRepository`さえ存在すれば
どちらの順序で実装しても、あるいは並行して実装してもよい。`component-
dependency.md`によれば両者は互いに依存していないため ― は、Delivery
Planningへの入力ではなく、この1つのユニット内部の実装順序の詳細である。
`unit-of-work.md`の実装上の注記を参照。）

## ビルド順序

このステージのNOTEにより本成果物のスコープ外とする: 2.7はトポロジーのみ
を記述するものであり、実装順序を推奨したり、クリティカルパスを特定して
はならない。ユニットが1つで依存関係のエッジもないため、Delivery Planning
（2.8）が解決すべきユニット間の順序制約は存在しない。単一の`cli-analyzer`
ユニットをいくつのBoltに分割し、どの順序で進めるかは、完全にDelivery
Planningの経済的な順序付けの判断に委ねられる。本成果物は、Bolt数や、
walking skeletonがユニット全体をカバーするのか一部のみをカバーするのか
について、一切の立場を取らない。
