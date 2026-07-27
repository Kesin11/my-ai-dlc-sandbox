# Units Generation — Questions

> `inception/application-design/{components,component-methods,services,component-dependency,decisions}.md`、
> `inception/requirements-analysis/requirements.md`、`inception/user-stories/stories.md` を参照している。
> スコープ: workshop（Standard depth）。目標範囲: 約5〜8件の質問。

## Q1. Unitの境界分割戦略

`application-design` では、モジュラーモノリスとして4つのコンポーネント
（CliRunner、Collector、Reporter、WorkflowRunRepository）と非巡回の
依存グラフがすでに確定している。Units Generationでは、Unitをこれらの
コンポーネントに1:1で対応させるべきか、それとも一部をグループ化すべきか？

- A. コンポーネントごとに1つのUnit（4つのUnit: cli、collector、reporter、storage）— すでに承認済みの境界をそのまま反映し、独立したビルド可能性を最大化する
- B. CollectorとWorkflowRunRepositoryを1つの「data」Unitにまとめ、CliRunnerとReporterは別々に保つ（3つのUnit）
- C. すべてを単一の「core」Unitにまとめる（1つのUnit）— ワークショップスコープの単独開発には最もシンプル
- X. その他（具体的に記述してください）

[Answer]: C

## Q2. Unitの粒度の好み

- A. 粗粒度 — Unit数を少なく、大きくする。クロスUnit調整のオーバーヘッドが少なく、ワークショップスコープの単独/小規模開発に適合する
- B. 細粒度 — Unit数を多く、小さくする。それぞれが独立してテスト/出荷可能
- X. その他（具体的に記述してください）

[Answer]: A

## Q3. 依存関係の順序に関する好み

`component-dependency.md` では、CliRunner → {Collector, Reporter} → WorkflowRunRepository → DuckDB という厳密なツリー構造が示されている。

- A. 厳密なトポロジカル順序のみ — ストレージを最初に構築し、次にcollector/reporter、最後にCLIの配線
- B. 独立したUnit間の並行実行を許可する — 例えばWorkflowRunRepositoryが存在すればCollectorとReporterは並行して構築できる
- X. その他（具体的に記述してください）

[Answer]: N/A — 矛盾チェックにより解決済み: Q1=C（単一のcore Unit）が確定している。Unitは1つしかないため、Unitレベルの並行性は適用されない。`component-dependency.md` によるトポロジカル順序（storage → collector/reporter → cli）は、Unit間の制約としてではなく、その単一Unit内部での実装順序のガイダンスとして適用される。

## Q4. Unit間の統合ポイント／契約

- A. 契約は `component-methods.md`（`collectRuns`、`generateReports`、`findExistingRunIds`、`saveRuns`、`queryRunsByRepo`）ですでに固定されたメソッドシグネチャそのものであり、ここで新たに定義すべき契約面はない
- B. `component-methods.md` がすでに規定している内容を超えて、追加の契約詳細（例: バージョン付きスキーマ）を定義する
- X. その他（具体的に記述してください）

[Answer]: A

## Q5. Unitごとのデプロイモデル

- A. すべてのUnitは単一のnpmパッケージデプロイとして出荷する（`decisions.md` のADR-001による単一デプロイ可能なモジュラーモノリスの決定と一致）— どのUnitも独立してデプロイされない
- B. 一部のUnit（例: Storage）は、個別にバージョン管理された内部ライブラリとしてパッケージ化する
- X. その他（具体的に記述してください）

[Answer]: A

## Q6. Unit種別のタグ付け

各Unitには、どのConstruction設計成果物が必要かを決定する `kind`（`service | spec | ui | packaging | library`）が付与される。

- A. 4つのUnitすべてを `kind: service` とする（あるいはCLIをラップするUnitのみを唯一の実行ファイルとし、残りをその内部モジュールとする）— これは単一のデプロイ対象であるため、単一のCLIパッケージが必要とする範囲を超えたNFR/インフラ設計マトリクスは、いずれのUnitにも不要
- B. WorkflowRunRepositoryを `kind: library`（再利用可能な内部モジュール、スタンドアロンのランタイムなし）とし、残りを `service` とする
- X. その他（具体的に記述してください）

[Answer]: A — 単一のUnitに `kind: service` をタグ付けする（デプロイ可能なCLIパッケージ）。これは、これが4つではなく1つのUnitであるという、解決済みのQ1/Q3の決定に基づく。

## Consolidated Summary Confirmation

prompt: "Does this all look correct before I generate the artifact?"
options: Looks correct / Request changes

[Answer]: Looks correct
