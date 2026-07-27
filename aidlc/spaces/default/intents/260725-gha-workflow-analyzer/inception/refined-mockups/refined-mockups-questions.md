# リファインドモックアップ — 質問

> Stage: refined-mockups (inception). Lead: aidlc-design-agent. Support:
> aidlc-product-agent. Scope: workshop (Standard depth). Source context:
> `inception/user-stories/stories.md`, `inception/requirements-analysis/requirements.md`,
> `inception/practices-discovery/team-practices.md`. No rough-mockups/user-flow
> artifacts exist (workshop scope has no Ideation phase) — design proceeds
> directly from user stories and requirements, per this stage's documented
> fallback for that case.
>
> This is a CLI tool (US5), so "UI" here means: (a) terminal/CLI output
> (progress, errors, exit messages) and (b) the generated static HTML report
> (US3/FR3.1, chart.js per `team-practices.md`). There is no interactive
> web app and no existing design system to map against.

## Q1. HTMLレポートの情報アーキテクチャ（`stories.md`の未解決事項を引き継ぐ）

`stories.md`のCarried-Forward Noteは、HTMLレポートのセクション順序/階層が未解決である
ことを指摘している。レポートはどのレイアウトを使うべきか？

- A. 単一ページで上から下へ：まずサマリー統計バナー、次にduration trendチャート、
     次にfailure-rateチャート、次にtrigger-typeの内訳、最後に生のrun一覧テーブル。
- B. ページ内セクション（Summary / Duration / Failures / Triggers / Runs）への
     リンクを持つスティッキーな上部ナビ付きの単一ページ。
- C. 各メトリクス領域（duration、failures、triggers）がそれぞれ独立して選択可能な
     タブになっているタブ/複数セクションレイアウト。
- D. ダッシュボードグリッド：4つのチャート/メトリクス領域すべてを、runsテーブルの
     上に2x2（またはそれに類する）グリッドで並べて表示する。
- X. その他（具体的に記載してください）

[Answer]: D

## Q2. CLIの進捗表示と完了時出力（US1、US3 — 出力パス + 進捗のAC）

US1は複数ページ収集中の段階的な進捗出力を要求し、US1とUS3の両方が完了時に出力パスを
印字することを要求している。このターミナル出力はどのような見た目にすべきか？

- A. 最小限：最後に「Collected N runs」の1行と、「Wrote report to <path>」の1行のみ
     — 進行中の更新はなし。
- B. 上書きされる単一の進捗行（例：「Collecting… 340 runs (page 4)」）、その後に
     件数とパスを含む最終サマリー行。
- C. 取得したページごとに1行を出力し（例：「Fetched page 4: 100 runs」）スクロール
     させ、その後に件数とパスを含む最終サマリー行。
- X. その他（具体的に記載してください）

[Answer]: A

**Revision note (reviewer iteration 1, NOT-READY):** 当初提示された選択肢Aの「進行中の
更新はなし」という記述と、`collect`側の出力パスの記載漏れの両方が、`stories.md`で既に
確認済みのMust-HaveであるUS1のAC（複数ページ収集中の段階的な進捗表示、完了時に書き込んだ
DuckDBファイルパスをCLIが出力すること）と矛盾していた — これは選択肢Aの文言の不備であり、
ユーザーの最小限出力という選好を再度議論し直すものではない。両方のACを満たしつつ「A」を
正しく解釈し直すと（最小限で低ノイズな出力、ページごとのスクロールなし）：収集中はその場で
更新される進捗行を1行表示し、最終行でrun数とDuckDBファイルパスの両方を名指しする。修正
済みのモックアップは`mockups.md`の「Screen/Surface 1」と`interaction-spec.md`の
「CollectResultLine」を参照。

## Q3. 設計対象とすべきターミナル状態（collect + reportコマンド）

ハッピーパスを超えて、CLIが明示的かつ人間が読めるメッセージで対応すべきターミナル状態は
何か（NFR3 / US1 AC3、US3 AC3、US5 AC4に基づく）？

- A. 認証失敗（トークンの欠落/無効）、空のストアに対するreport要求、使用方法エラー
     （repo引数の欠落）のみ — requirements.mdで既に名指しされているFR3.5/US1-AC3/
     US5-AC4の3ケース。
- B. Aのすべてに加え、レート制限/リトライ中のメッセージ表示（US2）と、HTMLは書き込まれ
     JSONが失敗した場合（またはその逆）の明確な「部分失敗」メッセージ。
- C. Bのすべてに加え、success 0件/全キャンセルのレポートケース（US3のゼロ除算安全AC）
     に対する明確なメッセージ。
- X. その他（具体的に記載してください）

[Answer]: A

## Q4. HTMLレポートのチャート種別（FR3.1：duration trends、success/failure rate、re-run frequency、trigger-typeの内訳）

`team-practices.md`はchart.jsをチャートライブラリとして固定している。各メトリクスは
どのチャート種別を使うべきか？

- A. Duration trend → 時系列の折れ線グラフ；success/failure rate → 積み上げ棒グラフ
     または円グラフ；re-run frequency → 棒グラフ；trigger-typeの内訳 → 円/ドーナツ
     グラフ。
- B. Duration trend → run単位の棒グラフ；success/failure rate → 単一のパーセンテージ
     統計タイル（チャートなし）；re-run frequency → 統計タイル；trigger-typeの内訳
     → 棒グラフ。
- X. その他（具体的に記載してください）

[Answer]: A

## Q5. 生成されるHTMLレポートのアクセシビリティ目標

このレポートはブラウザで開かれる静的なローカル生成ファイルであり、ホスティングされる
製品ではない。どのアクセシビリティレベルを目標とすべきか？

- A. WCAG 2.1 AA基準（セマンティックなHTML、十分なカラーコントラスト、チャートデータの
     アクセシブルテーブルでの提供、alt/aria対応のラベリング） — `aidlc-design-agent`の
     デフォルト原則と同水準。
- B. ベストエフォートのみ：妥当なコントラストとセマンティックなHTMLは確保するが、
     チャートに対するスクリーンリーダー専用のアクセシブルテーブル代替は提供しない
     （これは内部診断ツールであり公開製品ではないことを踏まえた合意済みのトレードオフ）。
- X. その他（具体的に記載してください）

[Answer]: B

## Q6. HTMLレポートのレスポンシブブレークポイント

- A. デスクトップ専用 — レスポンシブブレークポイントなし。レポートはデスクトップ/
     ラップトップのブラウザビューポートを前提とする（内部診断ツールであり、
     requirements.mdやstories.mdのどこにもモバイルのユースケースは記載されていない）。
- B. デスクトップ + タブレット — 1024px未満で単一カラムに折り返すが、専用のモバイル
     （768px未満）レイアウトはなし。
- C. 完全レスポンシブ — `component-spec-template.md`の標準的な3段階テーブルに従った
     モバイル、タブレット、デスクトップのブレークポイント。
- X. その他（具体的に記載してください）

[Answer]: A

## Q7. JSONレポートの開発者体験（US4 — 他のツール/スクリプトが消費する）

JSON出力の「開発者体験」について（ビジュアルUIはないが、消費契約としての体験）：

- A. HTMLレポートと並ぶ固定の予測可能なファイル名の、単一のフラットなJSONファイル。
     整形済み（人間が差分を追える）で、US4 AC3の`runs`/`summary`/`generatedAt`の
     構造に一致する。
- B. Aと同じ構造だが、機械による消費専用のためミニファイ（整形なし）する。
- X. その他（具体的に記載してください）

[Answer]: A

## Q8. デザインシステムマッピング

このグリーンフィールドCLIツールには、既存のデザインシステムやコンポーネント
ライブラリは存在しない。`design-system-mapping.md`はどのようにスコープすべきか？

- A. 存在しない外部システムにマッピングするのではなく、このプロジェクト専用の
     最小限で自己完結したトークンセット（success/failure/cancelledのステータス
     カラー用の小さなカラーパレットと、chart.jsのデフォルトテーマ設定）を定義する。
- B. 正式なdesign-system-mapping成果物の内容は省略し、該当するものがない旨を
     明示的に記載する。センサー準拠のためファイルをスタブ化するのみ。
- X. その他（具体的に記載してください）

[Answer]: B

## Consolidated Summary Confirmation

prompt: "Does this all look correct before I generate the artifact?"
header: Confirm
multiSelect: false
options:
  - label: Looks correct
    description: Generate the artifact from these answers
  - label: Request changes
    description: Revise one or more answers before generation

[Answer]: Looks correct
