# 実行計画

## 詳細分析サマリー

### 変更インパクト評価
- **ユーザー向け変更**: Yes — CLIコマンド（fetch, report, ui）がすべてユーザーが直接操作する
- **構造的変更**: Yes — 新規プロジェクト（Greenfield）として全コンポーネントを新規作成
- **データモデル変更**: Yes — DuckDBにワークフロー実行データを格納するスキーマを設計する
- **API変更**: Yes — GitHub Actions APIとの連携インターフェースを設計する
- **NFRインパクト**: Yes — GitHub APIレート制限への対応が必要

### リスク評価
- **リスクレベル**: Low
- **ロールバック複雑度**: Easy（ローカルPoCのため）
- **テスト複雑度**: Moderate（DuckDB連携・GitHub API連携のモック設計が必要）

---

## ワークフロー可視化

```
INCEPTION PHASE
  [済] Workspace Detection
  [済] Reverse Engineering    ← SKIPPED (Greenfield)
  [済] Requirements Analysis
  [済] User Stories
  [済] Workflow Planning       ← 現在
  [実行] Application Design
  [SKIP] Units Generation     ← 単一ユニットのPoC
  
CONSTRUCTION PHASE (単一ユニット)
  [実行] Functional Design     ← DuckDBスキーマ・集計ロジック
  [実行] NFR Requirements      ← CLIフレームワーク・APIレート制限
  [実行] NFR Design
  [SKIP] Infrastructure Design ← ローカルのみ・クラウドインフラなし
  [実行] Code Generation       ← 常時
  [実行] Build and Test        ← 常時

OPERATIONS PHASE
  [--] Operations              ← PLACEHOLDER
```

---

## 実行フェーズ一覧

### 🔵 INCEPTION PHASE
- [x] Workspace Detection（完了）
- [x] Reverse Engineering（スキップ — Greenfield）
- [x] Requirements Analysis（完了）
- [x] User Stories（完了）
- [x] Workflow Planning（完了）
- [ ] Application Design — **実行**
  - **理由**: GitHub APIクライアント、DuckDBストア、集計エンジン、レポートフォーマッターという新規コンポーネントの設計が必要
- [ ] Units Generation — **スキップ**
  - **理由**: 単一ユニット構成のPoCであり、分解は不要

### 🟢 CONSTRUCTION PHASE（単一ユニット）
- [ ] Functional Design — **実行**
  - **理由**: DuckDBのスキーマ設計、p95/中央値/最大値の集計ロジック、ワークフローフィルタリングのビジネスルール設計が必要
- [ ] NFR Requirements — **実行**
  - **理由**: CLIフレームワーク選定（yargs, commander 等）、GitHub APIレート制限対応、fast-checkフレームワーク設定が必要
- [ ] NFR Design — **実行**
  - **理由**: NFR Requirementsが実行されるため。リトライロジック・エラーハンドリングのパターン設計
- [ ] Infrastructure Design — **スキップ**
  - **理由**: ローカル環境のみのPoC。クラウドインフラ・デプロイ設計は不要
- [ ] Code Generation — **実行**（常時）
  - **理由**: コード生成フェーズは常時実行
- [ ] Build and Test — **実行**（常時）
  - **理由**: ビルド・テスト手順は常時生成

### 🟡 OPERATIONS PHASE
- [ ] Operations — PLACEHOLDER
  - **理由**: 将来の拡張用。現時点では対象外

---

## 実行ステージ数
- **実行**: 6ステージ（Application Design, Functional Design, NFR Requirements, NFR Design, Code Generation, Build and Test）
- **スキップ**: 3ステージ（Reverse Engineering, Units Generation, Infrastructure Design）

## 成功基準
- **主目的**: GitHub Actions実行データの収集・集計・レポートが動作するPoCの完成
- **主要成果物**:
  - TypeScript/Node.js CLIツール（fetch, report, ui サブコマンド）
  - DuckDBによるローカルデータ保存
  - テキスト・JSON出力対応
  - DuckDB UI起動サポート
- **品質ゲート**:
  - ユニットテスト通過
  - PBT（部分適用）: PBT-02, 03, 07, 08, 09 準拠
  - `pnpm` でのビルド・実行確認
