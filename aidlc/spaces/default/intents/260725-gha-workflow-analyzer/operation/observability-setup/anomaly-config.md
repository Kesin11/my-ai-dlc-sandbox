# 異常検知設定 — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md` を参照する。
> `monitoring-design.md`/`infrastructure-services.md` は存在しない —
> `infrastructure-design` は自己スキップされた（クラウド/AWSインフラなし）。

## 立場: CloudWatch異常検知なし

異常検知（CloudWatchの統計的異常検知アラームなど）は、稼働中のサービスから
継続的に送出されるデータポイントのストリームから、メトリクスの期待範囲を
時系列でモデリングするものである。このツールにはそのようなストリームが
存在しない。1回の呼び出しにつき最大で1つの終了コードと1つの進捗トレースを
生成するのみで、サンプリング対象となる継続稼働プロセスは存在しない
（`reliability-design.md`；`slo-config.md`の「SLO/SLIなし」という立場）。
異常検知モデルがフィットさせるべきメトリクスの時系列自体が存在しない。

## 実務上の意味

- CloudWatch（または同等の）異常検知モデルは設定されていない — アタッチ
  対象となるメトリクス名前空間自体が存在しない。
- 「この実行は異常な振る舞いをしているか」を判断するための最も近い
  シグナルは、`dashboards.md`に既に文書化されているゴールデンシグナルの
  ペア（終了コード、進捗カウント）である — CIログやターミナル出力を
  確認する人間が、ある実行の`runningCount`の推移や終了コードを自身の
  期待値と比較することはできるが、それは自動化された異常検知ではなく
  手動でのチェックにとどまる。
- 将来のバージョンで永続的/スケジュール実行のパターン（定期実行される
  収集処理など）が導入される場合は、その時点のNFR設計ステージで本判断を
  見直すこと。そこで初めて実際のメトリクス系列が存在するようになる。

このステージによって新たな計装や設定は追加されない。
