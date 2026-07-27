# CD設定 — GitHub Actions Workflow Run Analyzer CLI

> 出典: `deployment-pipeline-questions.md`(Q1 = A、Q2 = A)。
> `construction/ci-pipeline/{ci-config,quality-gates}.md`を参照。
> `deployment-architecture.md`/`cicd-pipeline.md`は存在しない —
> `infrastructure-design`ステージが本インテントを自己スキップしたため
> (`application-design/services.md`のQ8 = A: このローカル専用CLIには
> クラウド/AWSインフラは適用されない)、CDパイプラインが対象とする
> デプロイ先が存在しない。

## 決定: CDパイプラインは構成しない(Q1 = A)

このツールにはデプロイされた環境が存在しない — ローカル専用のCLIである
(`team.md`のDeploymentセクション: 「当面は配布を検討していない…インストール
手順はREADMEに記載する(クローン+ビルド+ローカル実行)」)。`ci-pipeline/ci-config.md`
は既に同じ理由で対応する上流の決定(CIパイプラインもなし)を記録済み。
継続的デプロイパイプラインがデプロイすべき対象は何も存在しない: サーバーなし、
ホスティング環境なし、この段階でのパッケージレジストリへの公開ステップもない。

この決定記録を超える`cd-config.md`は生成されない — 記述すべきパイプライン
設定が存在しないためである。

## 将来の配布パイプラインに向けて記録された意図(Q2 = A)

将来、配布(npm publish、GitHub Releases、あるいは類似のもの — 今回の
インテントからは示唆されない将来の人間による決定)が追加される場合には、
`ci-pipeline/quality-gates.md`で既に定められている同じ品質ゲートの下限
(ビルド+型チェック+リント+ユニットテスト、すべて必須、例外なし)が、
いかなる公開ステップの前提条件としても適用される。これはいまここに記録して
おくことで、将来の決定がゲートポリシーをゼロから導き直す必要をなくすためで
あり、決めるべきは公開/リリースの仕組みそのものだけとなる。
