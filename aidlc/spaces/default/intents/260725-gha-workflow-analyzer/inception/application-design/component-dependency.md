# コンポーネント依存関係 — GitHub Actions Workflow Run Analyzer CLI

> ソース: `components.md`、`services.md`。参照:
> `inception/requirements-analysis/requirements.md`。

## 依存関係マトリクス

| コンポーネント | 依存先 | 通信パターン |
|---|---|---|
| CliRunner | Collector | 同期（await）、インプロセス |
| CliRunner | Reporter | 同期（await）、インプロセス |
| Collector | WorkflowRunRepository | 同期（await）、インプロセス |
| Collector | GitHub Actions API（外部） | 非同期 HTTPS、リトライあり |
| Reporter | WorkflowRunRepository | 同期（await）、インプロセス |
| Reporter | ファイルシステム（外部） | 非同期書き込み |
| WorkflowRunRepository | DuckDB ファイル（外部） | 組み込み、ネットワークなし |

**どのコンポーネントも `CliRunner` に依存していない** — これは依存関係
グラフの頂点である（他のコンポーネントが呼び出すサービスではなく、
オーケストレーター）。そのため、グラフは構造上非巡回である
（Architecture Patterns のモジュラーモノリスのルール「モジュール間の
依存関係は非巡回で明示的に宣言される」による）。

**`Collector` と `Reporter` は互いに依存していない** — これは
`team-practices.md` の「Reporting レイヤーは Storage レイヤーの
クエリインターフェースのみに依存し、Collection レイヤーには決して
直接依存しない」というルールの具体的な実装である。レポートは
Collector や GitHub API を一切介さずに、既に収集済みのデータから
再生成できる（FR2.3）。

## 依存関係グラフ（テキスト形式）

```
CliRunner
  ├── Collector
  │     ├── WorkflowRunRepository
  │     │     └── DuckDB ファイル
  │     └── GitHub Actions API（外部、@octokit 経由）
  └── Reporter
        ├── WorkflowRunRepository
        │     └── DuckDB ファイル
        └── ファイルシステム（HTML + JSON 出力）
```

## データフロー

1. **収集フロー:** `CliRunner` → `Collector.collectRuns()` →
   `WorkflowRunRepository.findExistingRunIds()`（読み取り）→ GitHub API
   （ページネーション付き取得、既存 ID に対してフィルタ）→
   `WorkflowRunRepository.saveRuns()`（書き込み、トランザクション）→
   `CliRunner` が最終サマリーと DB パスを出力する。
2. **レポートフロー:** `CliRunner` → `Reporter.generateReports()` →
   `WorkflowRunRepository.queryRunsByRepo()`（読み取り専用）→
   メモリ上でメトリクスを集計 → HTML ファイルの書き込み + JSON
   ファイルの書き込み（独立して）→ `CliRunner` が両方の出力パスを
   出力する。

レポートフローのどのステップも `Collector` や GitHub API へ戻ることは
ない（FR2.3、FR3.3）— これは上記の依存関係マトリクスにより構造的に
強制されている（Reporter は Collector にも外部の GitHub API にも
エッジを持たない）。

## 共有リソース

- **DuckDB ファイル:** コンポーネント間で共有される唯一のリソース
  （`Collector` が書き込み、`Reporter` が読み取り、いずれも
  `WorkflowRunRepository` を経由する — 直接ではない）。C2 の手動
  起動のみという制約と NFR1 の小規模ターゲットを踏まえ、単一ライター
  で十分と仮定している。並行実行を求める FR/NFR が存在しないため、
  同時アクセスに対するロック設計はここでは導入しない。
- 他に共有リソースは存在しない（共有キャッシュなし、`GITHUB_TOKEN`
  環境変数以外の共有設定ストアなし。この変数は `Collector` のみが
  読み取る）。
