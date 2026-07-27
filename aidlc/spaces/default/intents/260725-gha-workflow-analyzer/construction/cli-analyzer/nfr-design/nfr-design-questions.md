# NFR Design — 質問事項 (Unit: cli-analyzer)

> スコープ: workshop（標準深度）。
> `construction/cli-analyzer/nfr-requirements/{performance,security,
> scalability,reliability}-requirements.md`、`tech-stack-decisions.md`、
> `construction/cli-analyzer/functional-design/business-logic-model.md`を参照。
> このローカル・シングルユーザーCLIツールについては、NFR Requirementsの
> ほとんどの判断が「対象外」/「明確な目標なし」だった
> （`nfr-requirements-questions.md`のQ2/Q3/Q4/Q5 = A）。
> このステージの質問は、それらの「対象外」という立場を蒸し返すのではなく、
> まだ具体的な*設計*パターンが必要な部分（リトライ/バックオフの実装形態、
> 認証情報の取り扱いの実装、コンポーネント/障害ドメインのマッピング）に
> 焦点を当てる。

## Q1 — リトライ/バックオフの実装パターン

`reliability-requirements.md`はリトライ定数（500ms/2倍/上限8秒、
合計4回試行）を確定した。これを実現する実装パターンは何か？

- A. `Collector`内部の小さな同期ヘルパー関数（例:
  `withRetry(fn, {baseDelayMs, multiplier, capMs, maxRetries})`）で、
  各GitHub APIページ取得呼び出しをラップする — サーキットブレーカーや
  バルクヘッドは用いない（並行負荷のないシングルユーザーCLIには過剰設計）。
- B. GitHub APIクライアントを囲むサーキットブレーカーパターン
  （open/half-open/closed状態）。
- X. その他（内容を明記）

[Answer]: A

## Q2 — セキュリティ設計: 認証情報の取り扱いの実装

`security-requirements.md`は「環境変数のみ、決してログに出力しない」を
確定した。「決してログに出力しない」を保証する具体的な実装パターンは何か？

- A. `Collector`は`collectRuns`の開始時に一度だけ`process.env.GITHUB_TOKEN`
  を読み取り、ローカル変数に格納する。この変数はいかなるログ/エラー整形関数にも
  渡さない。すべての`CollectError`のバリアントは固定のメッセージテンプレートから
  構築され、トークンの値やトークンをエコーバックしうる生のAPIリクエスト/
  レスポンスボディを一切補間しない。
- B. さらに、「ログに渡さない」ことを超えた多層防御として、
  正規表現ベースのスクラバーによってトークンらしき部分文字列を
  すべての出力からマスキングする。
- X. その他（内容を明記）

[Answer]: A

## Q3 — 障害ドメイン/ブラスト半径のマッピング

`logical-components.md`はコンポーネント単位の障害ドメイン図で
Infrastructure Designへの橋渡しを行う。モジュラーモノリスの単一プロセス
アーキテクチャ（クラウドインフラなし、`application-design/services.md`より）
を踏まえると、障害ドメインの粒度はどうあるべきか？

- A. 単一の障害ドメイン — CLIプロセス全体が一つのブラスト半径であり、
  いずれかのコンポーネントが未処理例外をスローすれば、プロセス全体が終了する。
  独立して障害を起こすサブプロセス、コンテナ、サービスを分離する対象はない
  （「AWS/クラウドインフラなし」という調査結果と一致）。
- B. プロセス内でのコンポーネント単位の障害ドメイン
  （例: Collectorの障害が進行中のReporter呼び出しをクラッシュさせない）—
  `CliRunner`は1回の呼び出しにつきCollector/Reporterのどちらか一方のみを
  呼び出すため（FR4.2、両者が同時に動くことはない）、ここでは該当しない。
- X. その他（内容を明記）

[Answer]: A

## 総合サマリーの確認

**プロンプト:** 成果物を生成する前に、この内容で問題ないか？

- 問題なし — この回答内容から成果物を生成する
- 変更を希望 — 生成前に一つ以上の回答を修正する

[Answer]: 問題なし
