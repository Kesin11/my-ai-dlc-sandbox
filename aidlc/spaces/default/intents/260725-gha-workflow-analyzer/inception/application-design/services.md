# サービス — GitHub Actions Workflow Run Analyzer CLI

> ソース: `components.md`、`application-design-questions.md`。参照:
> `inception/practices-discovery/team-practices.md`。

## サービストポロジー

これは**単一プロセス、単一デプロイのモジュラーモノリス**である
（Q7 = A）— 分散システムの意味での独立してデプロイ/独立してスケール
される「サービス」は存在しない。`components.md` の4つのコンポーネント
（CliRunner、Collector、Reporter、WorkflowRunRepository）が、この
ステージが生み出す「サービス」に最も近い等価物であり、その役割で
ここに文書化する。

## オーケストレーションパターン: オーケストレーション、コレオグラフィではない

`CliRunner` は唯一のオーケストレーターである: `Collector` または
`Reporter` を直接呼び出し、1回の CLI 起動のエンドツーエンドのフロー
を所有する。`Collector` と `Reporter` は互いを呼び出すこともなく、
互いが反応するためのイベントを発行することもない — コレオグラフィ
もメッセージブローカーも共有イベントバスも存在しない（Q2）。直接の
呼び出し/戻り値以外の唯一のコンポーネント間シグナルは、`CliRunner`
が `Collector` に渡す `onProgress` コールバック（Q2 = B）であり、
これも依然として同期的なインプロセスの仕組みである。

## 通信契約

| From | To | 仕組み | 契約 |
|---|---|---|---|
| CliRunner | Collector | 直接の非同期関数呼び出し | `collectRuns(repo, { onProgress }) → Promise<Result<CollectSummary, CollectError>>` |
| CliRunner | Reporter | 直接の非同期関数呼び出し | `generateReports(repo) → Promise<Result<ReportSummary, ReportError>>` |
| Collector | WorkflowRunRepository | 直接の非同期関数呼び出し | `findExistingRunIds`、`saveRuns` |
| Reporter | WorkflowRunRepository | 直接の非同期関数呼び出し | `queryRunsByRepo` |
| Collector | GitHub Actions API（外部） | `@octokit` 経由の HTTPS | ページネーション付き REST 呼び出し、Q6 に従いリトライあり |
| Reporter | ファイルシステム（外部） | Node `fs` 書き込み | HTML + JSON レポートファイル |
| WorkflowRunRepository | DuckDB ファイル（外部） | DuckDB Node バインディング | ローカルの組み込みデータベース、ネットワークなし |

すべてのインプロセス呼び出しは、スローする代わりに `Result<T, E>`
（`neverthrow`、Q5）を返す — これはこのシステムのすべてのコンポー
ネント境界に共通する「サービス契約」のスタイルであり、これらの
コンポーネント間にネットワークが存在しないことを踏まえ、ネットワーク
API 契約の代わりとなるものである。

## ライフサイクルとスケーリングの特性

- **ライフサイクル:** それぞれの CLI 起動は単一の短命プロセスである
  — 開始し、1つのコマンド（`collect` または `report`）を実行し、
  終了する。長時間稼働するサーバープロセスも、バックグラウンド
  ワーカーもない（C2: 手動起動のみ）。
- **スケーリング:** 従来の意味では該当しない — 1人のユーザーが一度に
  1つのコマンドを1つのローカル DuckDB ファイルに対して実行する
  （NFR1: 小規模、数百〜数千件の実行）。同時起動の処理はこのステージ
  では設計されていない（どの FR/NFR にも命名されていない）。もしこれ
  が将来問題になるなら、それは後の NFR Requirements/NFR Design の
  パスで扱うべきであり、ここで作り出すものではない。
- **State:** すべての状態は `WorkflowRunRepository` が所有する DuckDB
  ファイルに存在する。`CliRunner`、`Collector`、`Reporter` は起動間
  でステートレスである。

## クラウド/インフラストラクチャサービス

なし。このシステムには AWS もその他のクラウドサービスも含まれない
（Q8 = A）— これは NFR5 と `team-practices.md` の Deployment 節に
従うローカル CLI ツールである。`aidlc-aws-platform-agent` はこの
成果物に貢献するサービスマッピングを持たない。
