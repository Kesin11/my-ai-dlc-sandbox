> このファイルはステージ実行中にオーケストレーターによって維持されます。観察はゲートの儀式で追記してください。ここを直接編集しないでください。

## Interpretations
- 2026-07-25T12:05:12Z — この単一プロセス CLI における「サービス」を、分散マイクロサービスではなく4つのコンポーネント自体（CliRunner/Collector/Reporter/WorkflowRunRepository）と解釈した。services.md 自体のテンプレート（オーケストレーションパターン、ライフサイクル、スケーリング）は、ネットワーク境界がなくても概念的には依然として適用できるため。

## Deviations
- 2026-07-25T12:05:12Z — Q2 の元のオプション A（「内部メッセージバスなし、イベントシステムなし」）は refined-mockups で確認済みの増分進捗 AC を実装不可能にしてしまう。ステージプロトコルの必須の矛盾検出に従い、A か B を黙って選ぶのではなく、この矛盾をユーザーに提示した。
- 2026-07-25T12:05:12Z — Q5 は提示された2つの選択肢（スローベースのマッピング、レイヤーごとの process.exit）のどちらでもなく「その他」（neverthrow/Result 型）として回答された。単なる小さな明確化ではなく実際のアーキテクチャ選択であるため、独自の ADR-002 として記録した。

## Tradeoffs
- 2026-07-25T12:05:12Z — 実行メタデータとジョブ/ステップ詳細のリポジトリを分割するのではなく、単一の WorkflowRunRepository（Q3=A）を選択した。FR3.1 のすべてのクエリが実行レベルであるため。「必要になれば後で分割する」という明示的な可逆性の注記とともに ADR-003 として記録した。
- 2026-07-25T12:05:12Z — 共有の RetryPolicy ユーティリティではなく、Collector に限定したリトライ/バックオフ（Q6=A）を選択した。2番目の利用者が存在しない時期尚早な抽象化を避けるため。ADR-006 として記録した。

## Open questions
- 2026-07-25T12:05:12Z — 未解決事項なし。8個の質問すべてに回答済みで「正しい」で確認済み。次のステージである Units Generation は、4つのコンポーネントがユニットに1対1で対応するのか、それとも Collector/Storage/Reporter がデリバリーシーケンシングのためにさらなるユニットレベルの分割に値するのかを確認すべき。

## Deviations (reviewer iteration 1)
- 2026-07-25T12:20:00Z — aidlc-architecture-reviewer-agent が NOT-READY を返した: component-methods.md の Reporter.generateReports() が存在しない「Reviewer note」を参照しており、フラットな ReportError ユニオンでは HTML 成功/JSON 失敗という部分的な結果を表現できなかった（Result<T,E> は二値であるため）。単一の Result<ReportSummary,ReportError> を Ok(ReportOutcome) に置き換えて修正した。ReportOutcome は出力フォーマットごとに独立した Result を1つずつ持ち、外側の Result は書き込み前に中断する2つのケース（空のストア、usage エラー）にのみ使用する。また、decisions.md の6つの ADR すべてに欠けていた、ADR テンプレートで必須の Date と References の節も追加した。
