# Evidence (Final — Step 5 Integration)

## 調査内容

- **リード(リポジトリルートの調査)**: `/home/kesin/github/kesin11/my-ai-dlc-sandbox`には
  AI-DLCワークスペースのスキャフォールディング(`aidlc/`、`.claude/`)、ほぼ空の
  `README.md`、`LICENSE`、そして放置されたIDE/dotfile/`node_modules`/`dist/`
  ディレクトリしか含まれていなかった。このプロジェクト自身のCLIツールに対する
  `package.json`、`src/`、`.github/workflows/`は発見時点で存在せず、プロジェクトが
  **グリーンフィールド**であり、逆算可能なCI、lint、テスト、デプロイメントの慣行が
  存在しないことが確認された。
- **Developer-agent(貢献)**: リードが軽視していた同じ放置`dist/`/`node_modules`の
  残骸を調査し、具体的なパッケージの組み合わせ — `@duckdb`(DuckDB Nodeバインディング)、
  `@octokit`(GitHub APIクライアント)、`commander`(CLI引数パース)、`chart.js`
  (HTMLレポートチャート) — を、まさにこのツールの形(GitHub API + DuckDB + CLI +
  HTMLチャート)に一致する先行するTypeScript/Node.jsプロトタイプの可能性として特定した。
  これを黙って破棄するのではなく、明示的なインタビューの質問として提起することを
  推奨した。
- **Quality-agent(貢献)**: `org.md`のスコープ別に分岐したデフォルト
  (mvp/feature/infra: 80%カバレッジフロア vs. poc/refactor/workshop: 既存スイートが
  グリーンのまま)に照らして草案のTesting Postureを評価し、3つの境界に対する
  テスト設計を精緻化した(GitHub APIモック、DuckDBの実インスタンス統合テスト、
  決定性リスクを指摘したレポート生成スナップショットテスト)。
- **Devsecops-agent(貢献)**: サーバーコンポーネントを持たないworkshopスコープの
  CLIツールについて、認証情報の扱い、依存関係スキャン、CIゲートの相応性を評価し、
  2つのMandatedルール候補と軽量なCIゲートの形を提案した。

## 参照したルールソース

- `aidlc/spaces/default/memory/org.md` — デフォルトの慣行内容(Way of Working、
  Walking Skeleton、Testing Posture、Deployment、Code Style)の唯一の出典。5つの
  セクションすべてを読み、適応させた。
- `aidlc/spaces/default/memory/team.md`、`project.md` — 読んだが、発見時点では
  両方とも空で、継承すべき事前のチーム/プロジェクトの確認事項はなかった。
- `aidlc/spaces/default/memory/phases/inception.md`および`phases/construction.md`
  — 草案作成時に考慮されたフェーズガードレール。developer-agentの貢献によれば、
  これらは3つの統合境界におけるエラー処理要件を直接裏付けた。

## 最終的なインタビューでの決定事項(信頼できる情報源、人間による確認済み)

1. **言語/スタック**: TypeScript/Node.js — `@octokit` + DuckDB Nodeバインディング +
   `commander` + `chart.js`。これはdeveloper-agentによる「先行するプロトタイプの
   可能性がある」という読みを裏付けるものであり、人間はこの組み合わせを選択された
   スタックとして明示的に指名した(Q1)。
2. **Way of Working**: `org.md`のデフォルトをそのまま採用 — トランクベース、
   Boltごとのスクワッシュマージ(Q2)。
3. **Walking Skeleton**: ON — Bolt 1はGitHub API fetch → DuckDB store → 最小限の
   レポートというエンドツーエンドの経路をゲート付きで実行し、エンドツーエンドの
   スモークテストを伴う(Q3)。
4. **Testing Posture**: quality-agentの3層境界戦略を提案通り採用 — GitHub APIは
   モック、DuckDBは実インスタンス統合テスト、レポート生成は非決定性を吸収する
   スナップショットテスト — 全体としてはMinimalテスト戦略のもとで(Q4)。
5. **Deployment**: 配布は明示的に先送り — ローカル/内部利用のみ、READMEでの
   インストール手順、この段階ではnpm publishもGitHub Releasesもなし(Q5)。これは
   リードの以前の草案提案(タグpush時のパッケージレジストリまたはGitHub Releases
   経由のパブリッシュ/リリースの構成)を**上書き**する。この案は3つの選択肢の
   うちの1つとして提示されたが選ばれなかった。
6. **Code Style**: 提示されたESLint + Prettierの選択肢の代わりに、明示的にlintと
   formatの両方にBiomeを使用する(Q6、「その他」の選択肢経由で回答)。
7. **Mandatedルール**: devsecops-agentの候補2件とも採用 — 環境変数/認証情報
   ヘルパー経由のみでのPAT、そして依存関係脆弱性スキャンの有効化(Q7: "A, B")。
8. **CI品質ゲート**: quality-agentとdevsecops-agentの両方の貢献によって提案された
   軽量なゲートをそのまま採用 — lint + build + テストがグリーン + シークレット
   スキャン、DAST/SAST/ペンテストツールは明示的になし(Q8)。

## サポートエージェントから維持されているポジション

3つの貢献ファイルはそれぞれ、リードの元の草案に対するOBJECTポジションを
記録していた。これらはすべて、リードの最終的な成果物にすでに組み込まれている
洗練であり、エスカレートすべき未解決の不一致ではない。

- **Quality-agentのOBJECT**(workshopスコープのカバレッジに関する帰結を明示すべき、
  カバレッジフロアがなくてもCIはlint/build/test-greenを実行すべき) — 両方の
  ポイントが`team-practices.md`の§ Testing Postureと§ CI Quality Gateにすでに
  明示的に記載されている。
- **Developer-agentのOBJECT**(放置されたパッケージの組み合わせは、ノイズではなく
  意味のあるシグナルであり、インタビューの明示的な質問とすべき) — これはQ1として
  そのまま採用され、人間の回答がこの読みを裏付けた。
- **Devsecops-agentのOBJECT**(Mandatedルールは裁量に任せるのではなく、インタビューへの
  強い推奨事項とすべき) — これはQ7となり、人間は両方の候補を採用した。

3つの貢献、リードの草案、人間のインタビューの回答の間には、解決されていない矛盾は
残っていない。人間の回答がリードの草案と異なった箇所(Deployment、Code Styleの
ツール選択)では、インタビューの回答が信頼できる情報源として扱われ、草案の代替案は
黙って破棄されるのではなく、上書きされたものとしてここに記録されている。

## 確信度と(インタビュー後の)ギャップ

- 5つの`team-practices.md`セクションすべてと追加されたCI Quality Gateセクションは、
  現在AFFIRMED(人間による確認済み)の内容となっており、DRAFTの言い回しは
  残っていない。
- `discovered-rules.md`は現在、2つのAFFIRMEDなMandatedルールと、それに対応する
  2つのForbiddenルールを持っており、devsecops-agentの貢献から直接引用され、
  Q7で確認されている。
- このステージからの未解決のギャップは残っていない。将来的な特化(例: 後の配布に
  関する決定、Minimalテスト戦略が見直される場合のカバレッジツールの選択)は
  後続のステージ(Application Design、将来のtesting-strategyステージなど)に
  先送りされており、このステージの成果物のギャップではない。
