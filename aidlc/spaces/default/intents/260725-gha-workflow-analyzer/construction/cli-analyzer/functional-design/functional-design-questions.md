# Functional Design — 質問（Unit: cli-analyzer）

> スコープ: workshop（Standard深度）。`unit-of-work.md`、
> `unit-of-work-story-map.md`、`requirements.md`、
> `application-design/{components,component-methods,services}.md`を
> 利用する。`component-methods.md`はすでにすべての公開メソッド
> シグネチャと`Result<T,E>`エラーユニオンを固定している — これらの
> 質問は、Application Designが意図的に未決定のまま残した、それらの
> メソッド*内部*のビジネスロジックの詳細（集計の計算式、エンティティの
> ライフサイクル、エッジケースのルール）を対象としており、コンポーネント
> の契約そのものを再検討するものではない。

## Q1 — 所要時間トレンドの集計（FR3.1）

`Reporter.generateReports`はHTMLレポート用に「所要時間トレンド」を
計算する。集計単位とウィンドウは何か?

- A. 日ごとにグルーピングされた実行所要時間の平均、全収集履歴に
  わたる（ローリングウィンドウなし — workshopスコープのローカル
  ツールとしては最もシンプル）。
- B. 日ごとにグルーピングされた実行所要時間の平均、直近30日間の
  ウィンドウのみ。
- C. 日ごとにグルーピングされた実行所要時間の（平均ではなく）中央値。
- D. ワークフロー名ごとにグルーピングされたトレンド（リポジトリ
  ごとだけでなく）。
- X. その他（具体的に記載）

[回答]: D — ワークフロー名ごとにグルーピングされたトレンド。
`WorkflowRun`を新しい`workflowName: string`フィールドで拡張する必要が
ある（application-designの`component-methods.md`には存在しない）
— フォローアップで意図的なFunctional Design拡張であることを確認、
FR1.4のrunごとのデータの一部として収集される。拡張については
`domain-entities.md`と`business-logic-model.md`を参照。

## Q2 — success/failure/cancelledレートの定義

FR3.1は「success/failureレート」を要求している。`cancelled`は
どう扱われるか?

- A. 3方向の分割: success % / failure % / cancelled %、すべて
  表示（cancelledはfailureに折り込まれない — それは区別された
  結果である、例えば置き換えられたrun）。`component-methods.md`の
  `WorkflowRun.conclusion`の3値型と一致する。
- B. 2方向の分割: success % / failure %、cancelledはfailureとして
  カウントされる。
- C. 2方向の分割: success % / non-success %、cancelledとfailure
  はどちらもnon-successだが区別されない。
- X. その他（具体的に記載）

[回答]: A

## Q3 — 再実行頻度の定義

FR1.4/FR3.1は「再実行回数」と「再実行頻度」を追跡する。レポートは
何を表示するか?

- A. 再実行頻度 = (`reRunCount > 0`のrunの数) / (総run数) —
  「少なくとも1回の再実行を必要としたrunの割合」。
- B. 再実行頻度 = すべての`reRunCount`値の合計 / 総run数 —
  「run一件あたりの平均再実行回数」。
- C. AとBの両方を並べて表示。
- X. その他（具体的に記載）

[回答]: A

## Q4 — トリガータイプ内訳の粒度

FR3.1の「トリガータイプ別の内訳」 — どのトリガー値が追跡されるか?

- A. `component-methods.md`の`WorkflowRun.trigger`型で名付けられた
  ちょうど4つ: `push`、`pull_request`、`schedule`、`other`。
- B. `other`をより細かいGitHubイベント名（`workflow_dispatch`、
  `release`など）にドメインエンティティレベルで展開する。
- X. その他（具体的に記載）

[回答]: A

## Q5 — ゼロデータ/ゼロ成功の境界処理

`Reporter`は「ゼロ行」ケース（FR3.5、すでに`EmptyStoreError`を
返す）と「行は存在するがすべてcancelledで成功が1件もない」ケース
（US3のゼロデータ境界AC）を、ゼロ除算なしで処理しなければならない。
分母のセグメントがゼロの場合のパーセンテージフィールドの正確な
ビジネスルールは何か?

- A. 総run数が0より大きいが特定のバケット（例: 失敗ゼロ件）が0の
  場合、そのバケットのパーセンテージを`0%`としてレンダリングする
  （`N/A`や空白ではない） — ここでは非ゼロの総数による除算は常に
  well-definedである。
- B. 「ゼロ件の発生」を「大きなサンプルの0パーセント」と区別する
  ために、発生件数がゼロのバケットには`N/A`をレンダリングする。
- X. その他（具体的に記載）

[回答]: A

## Q6 — ドメインエンティティのライフサイクル状態

`domain-entities.md`は`WorkflowRun`のライフサイクルを文書化する
必要がある。`component-methods.md`の型によれば、`conclusion`は
`success | failure | cancelled`のいずれかである — これは真の
ステートマシン（runがこれらの間を遷移する）か、それとも収集時点で
固定される終端分類か?

- A. 終端分類のみ — このツールがGitHub API経由であるrunを収集
  する時点で、そのrunはすでに終了している；このツール内でモデル
  化すべき状態遷移はない（`queued`/`in_progress`状態は収集され
  ない）。OQ1のまだ未解決の質問（再実行更新について）と一致する；
  収集時点で固定され、このツール内で進化しないものとして扱う。
- B. 真のライフサイクルをモデル化すべき（`queued → in_progress →
  completed`）、現在は終端状態のみが収集されているとしても、
  将来のin-progress追跡の余地を残すために。
- X. その他（具体的に記載）

[回答]: A

## Q7 — `findExistingRunIds`のスコープに関するビジネスルール

`Collector`はページネーションの前に`findExistingRunIds(repo)`を
呼び出す（application-designのQ4）。「既に収集済み」はリポジトリ
ごとのみにスコープされるのか、それとも同じrun IDが理論上2つの
異なるリポジトリのデータにまたがって出現しうるのか（複合キーが
必要か）?

- A. リポジトリごとのスコープで十分 — GitHubのrun IDはGitHub全体で
  グローバルに一意であるため、複合キーは不要；`findExistingRunIds`
  が`repo`でフィルタリングするのは純粋にパフォーマンス/クエリ形状
  の選択であり、正しさの要件ではない。
- B. 正しさのためには複合キー`(owner, repo, runId)`が必要である。
- X. その他（具体的に記載）

[回答]: A

## 統合サマリーの確認

**プロンプト:** 成果物を生成する前に、これで全て正しいですか?

- 正しく見える — この回答から成果物を生成する
- 変更を要求 — 生成前に1つ以上の回答を修正する

[回答]: 正しく見える
