# cli/ レイヤー — コードサマリー

## 実装ファイル

| ファイル | 説明 |
|---|---|
| `src/cli/index.ts` | `buildProgram()` — commander.js サブコマンド定義（fetch/report/ui）。`main()` はESM直接実行時のみ起動。 |

## テスト

| ファイル | テスト数 | カバー観点 |
|---|---|---|
| `src/cli/index.test.ts` | 8 | コマンド存在確認、必須オプション、デフォルト値 |

## 実装メモ

- ESM環境でのテスト汚染防止: `process.argv[1] === fileURLToPath(import.meta.url)` でmain()をガード
- エラー出力は `console.error(formatError(err))` + `process.exit(1)`（Pattern 2に準拠）
- `--format` のデフォルトは `html`
