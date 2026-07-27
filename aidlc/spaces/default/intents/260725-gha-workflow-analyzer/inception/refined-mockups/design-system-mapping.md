# デザインシステムマッピング

> Source: `refined-mockups-questions.md` Q8 (answered B). Consumes
> `inception/practices-discovery/team-practices.md`.

## 正式なデザインシステムは適用されない

これはグリーンフィールドのCLIツールである（`inception/practices-discovery/team-practices.md`
はスタックをTypeScript/Node.js + `@octokit` + DuckDBバインディング + `commander` + `chart.js`
に固定しており、そのスタックにUIコンポーネントライブラリやデザインシステムは含まれていない）。
本プロジェクトのUI表面（ターミナル出力、生成されるHTMLレポート）を突き合わせるべき、既存の
デザインシステム、コンポーネントライブラリ、ブランドガイドラインは存在しない。

Q8の確定回答（B）に基づき、この成果物は意図的にスタブとする。プロジェクト固有のトークン
セット、カラーパレット、コンポーネントライブラリへのマッピングはここでは定義しない。将来の
ステージや後続のインテントでデザインシステムが導入される場合（例：ツールがホスト型ダッシュ
ボードへ発展する場合 — `requirements.md`により現時点では明示的にスコープ外）、このファイルが
そのマッピングを記録する場所となる。

チャートのスタイリング、ステータスカラーの選定、HTMLレポートのビジュアルテーマは、Functional
Design / Code Generationが決定すべき通常の実装詳細として扱う（後続のステージで別途指定しない
限りchart.js自身のデフォルトを使用する） — 文書化されたデザインシステム契約としては扱わない。
