# Build Instructions

## Prerequisites
- **Build Tool**: TypeScript Compiler (`tsc`) v6.x
- **Package Manager**: pnpm v11+
- **Dependencies**: See `package.json`
- **Environment Variables**: `GITHUB_TOKEN` (必須 — fetch コマンド実行時)
- **System Requirements**: Node.js v26+, Linux/macOS

## Build Steps

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment
```bash
export GITHUB_TOKEN=<your_github_token>
```

### 3. Build All Units
```bash
pnpm build
```
TypeScript → JavaScript へのコンパイル（`tsc`）。出力先: `dist/`

### 4. Verify Build Success
- **Expected Output**: エラー・警告なしで終了（exit 0）
- **Build Artifacts**:
  - `dist/cli/index.js` — CLI エントリポイント
  - `dist/domain/*.js` — ドメインロジック
  - `dist/infra/*.js` — インフラ層
  - `dist/services/*.js` — サービス層
  - `dist/types.js` — 型定義
- **Type Check (noEmit)**:
```bash
pnpm typecheck
```

## Troubleshooting

### Build Fails with TypeScript Errors
- **Cause**: 型エラーまたは import パスの誤り
- **Solution**: `pnpm typecheck` でエラー箇所を特定し修正

### `pnpm install` fails
- **Cause**: Node.js バージョン不足（<26）
- **Solution**: `node --version` を確認し、v26+ に更新
