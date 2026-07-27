# SLO/SLI設定 — GitHub Actions Workflow Run Analyzer CLI

> `construction/cli-analyzer/nfr-design/performance-design.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md` を参照する。
> `monitoring-design.md`/`infrastructure-services.md` は存在しない —
> `infrastructure-design` は自己スキップされた（クラウド/AWSインフラなし）。

## Q2 = A: SLO/SLIは定義しない

`performance-design.md`は既にハードなレイテンシ/スループット目標を設定
していない（`performance-requirements.md` Q2 = A）、また
`reliability-design.md`も既に稼働率/ヘルスチェックの適用可能性を却下
している（長時間稼働プロセスがないため）。両者と整合し、このステージも
このツールに対して**Service Level Objective**および**Service Level
Indicator**を**一切定義しない**:

- 可用性SLOなし — 「可用」であるべきサービスが存在しない。ツールは呼び
  出されたときに成功して実行されるか、そうでないかのどちらかである。
- レイテンシSLOなし — 上流で固定のスループット/レイテンシ目標が設定
  されたことは一度もなく、ここでも導入しない。
- エラーバジェットなし、バーンレート追跡なし、エラーバジェットポリシー
  なし — これらはいずれも、このプロジェクトには存在しないSLOから派生
  するものである。

## 非公式な目標すら設けない理由（Q2 = AがQ2 = Bより優先して解決された）

非公式で強制力のない目標（「MランについてN秒未満でcollectが完了すべき」）
は検討されたが却下された: このプロジェクトにはまだ測定済みのベースライン
が存在せず（グリーンフィールド、初回リリース）、ここに書く数値は根拠に
基づいた目標ではなく、根拠のない推測になってしまう。`performance-design.md`
自身の「明示的に先送り」というセクションが既に正しいプロセスを示している
— 実際の利用データが存在するようになった時点で、将来の要件分析パスが
具体的な目標を設定する。ここで推測の数値を重複して書くことは、その文書化
された先送りと矛盾することになる。

## 見直しトリガー

`performance-design.md`より: 「実運用で実際のパフォーマンス問題が観測
された場合... 将来の要件分析パスが具体的な目標を設定すべきである」。この
ステージはその判断を先取りしない。
