# 論理コンポーネント — Unit: cli-analyzer

> ソース: `nfr-design-questions.md` Q3 (= A)。
> `nfr-requirements/{scalability,reliability}-requirements.md`、
> `functional-design/business-logic-model.md` を参照。
> このステージからInfrastructure Designへの橋渡しとなる。

## 障害ドメイン: 単一 (Q3 = A)

`cli-analyzer` CLIプロセス全体が単一の障害ドメイン — 単一のブラスト半径である。
いずれかのコンポーネント（`CliRunner`、`Collector`、`Reporter`、
`WorkflowRunRepository`）が未処理の例外をスローすると、プロセス全体が終了する。
独立して障害を起こすサブプロセス、コンテナ、サービスは存在せず、
`services.md`の「AWSやその他のクラウドサービスなし」という調査結果や
モジュラーモノリスのアーキテクチャスタイル
（`application-design/components.md`）と一致する。

プロセス内でのコンポーネント単位の障害ドメインについても検討したが、採用しなかった
（Q3 選択肢B）: `CliRunner`は1回の呼び出しにつき`Collector`/`Reporter`の
どちらか一方のみをディスパッチする（FR4.2） — これらは1回のプロセス実行内で
同時に動作することは決してないため、一方の障害を他方の進行中の作業から
分離する意味を持つシナリオは存在しない。

## コンポーネント一覧（application-designから再掲、変更なし）

| コンポーネント | 役割 | 障害モード | ブラスト半径 |
|---|---|---|---|
| `CliRunner` | エントリーポイント、ディスパッチ、終了コードのマッピング | 引数パース失敗 | プロセス全体（ディスパッチ前に終了、BR15） |
| `Collector` | GitHub APIの収集 | 認証/リトライ枯渇/ストレージエラー | プロセス全体（`CollectError`が`CliRunner`まで伝播） |
| `Reporter` | レポート生成 | ストア空/書き込みエラー | プロセス全体（`Result`が`CliRunner`まで伝播） |
| `WorkflowRunRepository` | DuckDBストレージ | ストレージエラー（ディスク満杯、ロック、スキーマ不一致） | プロセス全体（`StorageError`が上位に伝播） |

## 共有リソースの特定

- **DuckDBファイル:** 唯一の共有された永続リソース。`Collector`
  （書き込みパス）と`Reporter`（読み込みパス）の両方が
  `WorkflowRunRepository`を経由してこれに依存するが、1回のプロセス呼び出し内で
  同時にアクセスすることは決してない（1回の呼び出しにつき`collect`/`report`
  のいずれか一方のみが実行される、FR4.2）。
- **`GITHUB_TOKEN`環境変数:** `Collector`のみが読み取る。インフラの意味での
  共有*リソース*ではないが、プロセスのライフタイム全体を通じて唯一の
  共有シークレットである（`security-design.md`）。
- この範囲において、他の共有リソース（キャッシュ、メッセージキュー、
  共有ネットワークサービスなど）は存在しない。

## Infrastructure Designへの橋渡し

このローカルCLIツールにはクラウド/AWSインフラが存在しないため
（`application-design/components.md`のQ8 = Aの調査結果、`services.md`の
「クラウド/インフラサービス: なし」セクション）、Infrastructure Designは
このUnitについて対象外/スキップと報告することが見込まれる —
`unit-of-work.md`自身の「`infrastructure-design`はConstruction時点で
対象外/スキップと報告することが見込まれる」という注記と整合している。
この論理コンポーネント図は、Infrastructure Designがこれに基づいて
何かを実施するためというより、主にトレーサビリティの完全性
（このステージの固定`produces`リスト）のために存在する。
