# ビルド手順 — GitHub Actions Workflow Run Analyzer CLI（`ghworkflow`）

> ソース: `construction/cli-analyzer/code-generation/{code-generation-plan,code-summary}.md`。
> code-generationステージのStep 1のプロジェクトセットアップとStep 12のドキュメント成果物を参照する。

## 依存パッケージのインストール

```bash
npm install
```

ランタイム依存（`@octokit/rest`、`duckdb`、`commander`、`chart.js`、`neverthrow`）と開発時依存（`typescript`、`@biomejs/biome`、`vitest`、`@types/node`、`msw`）をインストールする。`duckdb` にはネイティブバインディングのpostinstallステップがある。`package.json` の `trustedDependencies` は `@biomejs/biome` のみをカバーしているため、デフォルトでライフサイクルスクリプトをブロックするパッケージマネージャー（例: Bun）を使用している場合は、`duckdb`、`esbuild`、`msw` も明示的に信頼する必要がある（`bun pm trust duckdb esbuild msw`）。これによりpostinstallステップ（ネイティブバインディングのビルド／ダウンロード、MSWサービスワーカーの初期化）が完了する。

## 環境設定

- **`GITHUB_TOKEN`**（または `GH_TOKEN` フォールバック）— Actions read権限を持つGitHub Personal Access Tokenで、`collect` に必要（ローカルのDuckDBデータのみを読む `report` には不要）。ワークスペースルートの `.env.example` を参照。実際のトークンをコミットしないこと。
- その他の環境変数、設定ファイル、ローカルサービス（データベース、キューなど）は不要 — DuckDBは組み込み／ファイルバックエンドであり、起動すべきサーバープロセスはない。

## ビルドコマンド

```bash
npm run build       # tsc -p tsconfig.json — src/ を dist/ にコンパイル
npm run typecheck   # tsc --noEmit — 型チェックのみ、出力なし
```

`npm run build` は `npm start` の実行や `dist/cli/index.js` の直接実行の前に必要。`vitest`（テスト）はTypeScriptソースに対して直接実行され、事前のビルドは不要。

## ビルド検証

```bash
node dist/cli/index.js --help
```

コンパイルされたbinエントリが読み込まれ、commanderが `collect`/`report` サブコマンドをランタイムのimportエラーなしに登録することを確認する（これは、`code-summary.md` の実装決定に文書化されている `duckdb`/`chart.js` の `createRequire` ランタイムロードパターンについて、`tsc`/`vitest` だけでは捕捉できないパッケージング上の問題が表面化する箇所でもある）。

## トラブルシューティング

| 症状 | 想定される原因 |
|---|---|
| `npm install` がハングする、またはネイティブモジュールの読み込みに失敗する | `duckdb` のpostinstall（ネイティブバインディング）がブロックされた — 上記の `trustedDependencies` の注意事項を参照 |
| `node dist/cli/index.js` が `require is not defined` / ESM importエラーをスローする | ソース変更後にビルドが実行されていない — `npm run build` を再実行する |
| `tsc --noEmit` は通るが `vitest run` が `duckdb`/`chart.js` のimportで失敗する | Node ≥18（`engines` フィールド）であることを確認する — 古いNodeでは `createRequire`/ESM相互運用が異なる |
| リント（`npm run lint`）が `aidlc/` 配下の無関係なファイルを検出する | 本ステージで修正済み — `biome.json` の `include` を、リポジトリ全体にマッチする素の `*.json` から `src/**/*.ts`、`tests/**/*.ts`、ルートの設定ファイルのみに絞り込んだ |
