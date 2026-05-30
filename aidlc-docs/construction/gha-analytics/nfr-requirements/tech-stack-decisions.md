# 技術スタック決定 — gha-analytics

## 確定済み技術スタック（全決定事項）

| カテゴリ | ライブラリ / ツール | バージョン | 決定理由 |
|---|---|---|---|
| 言語 | TypeScript | インストール時の最新版 | 型安全・neverthrowとの相性 |
| ランタイム | Node.js | 26以上 | ユーザー指定（現行バージョン） |
| パッケージマネージャー | pnpm | 11系最新版 | ユーザー指定 |
| CLIフレームワーク | commander.js | インストール時の最新版 | シンプル・軽量、サブコマンド対応 |
| GitHub APIクライアント | @octokit/rest | インストール時の最新版 | GitHub公式・paginate.iterator()内包 |
| DuckDB バインディング | @duckdb/node-api | インストール時の最新版 | 新しい非同期API・型安全 |
| エラーハンドリング | neverthrow | インストール時の最新版 | Result型で型レベルのエラー表現 |
| テストランナー | Vitest | インストール時の最新版 | ESM/TypeScriptネイティブ・高速 |
| チャートライブラリ | chart.js | インストール時の最新版 | HTMLインライン埋め込み可・軽量 |
| 対応OS | Linux のみ | — | ユーザー指定 |

> **バージョン管理方針**: `pnpm add <package>` で各パッケージの最新版をインストールし、
> package.json には `pnpm` が解決した `^x.y.z` 形式のバージョンを記録する（`"latest"` は使用しない）。

---

## 依存関係一覧（package.json 構成）

```json
{
  "dependencies": {
    "@octokit/rest": "^x.y.z",
    "@octokit/plugin-retry": "^x.y.z",
    "@duckdb/node-api": "^x.y.z",
    "commander": "^x.y.z",
    "neverthrow": "^x.y.z",
    "chart.js": "^x.y.z"
  },
  "devDependencies": {
    "typescript": "^x.y.z",
    "vitest": "^x.y.z"
  },
  "engines": {
    "node": ">=26",
    "pnpm": ">=11"
  }
}
```

> 実際のバージョン番号は `pnpm add` 実行時に確定する（Code Generation フェーズで解決）。

---

## 対応しないNFR（PoC水準のため）

| 項目 | 理由 |
|---|---|
| プロパティベーステスト（fast-check） | PoC規模では通常のVitestテストで十分と判断 |
| コードカバレッジ計測 | PoC目的のため不要 |
| 高可用性・冗長化 | ローカルCLIのため不要 |
| スケーラビリティ | 単一ユーザー・単一マシンのため不要 |
| 監視・アラート | PoC目的のため不要（本番利用時に検討） |
| セキュリティ拡張（拡張機能） | PoC/プロトタイプのため無効化済み |
