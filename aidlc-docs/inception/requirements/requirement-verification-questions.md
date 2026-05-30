# 要件確認の質問

AI-DLCワークフローを進めるにあたり、以下の質問にお答えください。
各質問の `[Answer]:` タグの後に、選択肢の文字（A、B、C、D など）を入力してください。
選択肢に該当するものがない場合は、最後の選択肢（Other）を選んで説明を追記してください。
すべての回答が完了したら「完了」とお知らせください。

---

## Question 1
どのようなアプリケーションやシステムを構築したいですか？

A) Webアプリケーション（フロントエンドとバックエンドを含む）
B) APIサービス・バックエンドのみ（REST API, GraphQL など）
C) CLIツール・コマンドラインアプリケーション
D) モバイルアプリケーション（iOS / Android）
E) バッチ処理・データパイプライン
X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

## Question 2
このプロジェクトの主な目的・解決したい課題は何ですか？

A) 社内業務の効率化・自動化
B) 外部向けサービスやプロダクトの提供
C) 学習・プロトタイプ・技術検証（PoC）
D) 既存システムのリプレース・移行
X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

## Question 3
想定するユーザーは誰ですか？

A) 社内の特定チームのみ（開発者、管理者など）
B) 社内の全従業員
C) 外部の一般ユーザー（一般公開）
D) 特定の企業・組織（B2B）
X) Other (please describe after [Answer]: tag below)

[Answer]: A

---

## Question 4
技術スタックの希望はありますか？

A) TypeScript / Node.js
B) Python
C) Java / Kotlin
D) Go
E) チームやプロジェクトの要件に合わせて提案してほしい
X) Other (please describe after [Answer]: tag below)

[Answer]: A 

---

## Question 5
このプロジェクトのスコープはどの程度ですか？

A) 小規模：単一機能・数画面程度（1〜2週間で完成するイメージ）
B) 中規模：複数機能・ある程度の業務フロー（1〜3ヶ月程度）
C) 大規模：複数システム連携・エンタープライズ規模（3ヶ月以上）
D) まだ決まっていない・提案してほしい
X) Other (please describe after [Answer]: tag below)

[Answer]: D

---

## Question 6
データの永続化（データベース）は必要ですか？

A) はい、リレーショナルDB（PostgreSQL, MySQLなど）
B) はい、NoSQLデータベース（MongoDB, DynamoDBなど）
C) はい、両方または種類は任せる
D) いいえ、ファイルやメモリのみで十分
X) Other (please describe after [Answer]: tag below)

[Answer]: D

---

## Question 7
デプロイ先・インフラの環境はどこですか？

A) クラウド（AWS / Azure / GCP）
B) オンプレミスサーバー
C) ローカル環境のみ（PoC・開発用）
D) まだ決まっていない・相談したい
X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

## Question: Security Extensions（セキュリティ拡張）
このプロジェクトにセキュリティルールを適用しますか？

A) はい — すべてのセキュリティルールをブロッキング制約として適用する（本番グレードのアプリケーションに推奨）
B) いいえ — セキュリティルールをスキップする（PoC、プロトタイプ、実験的プロジェクトに適切）
X) Other (please describe after [Answer]: tag below)

[Answer]: B

---

## Question: Property-Based Testing（プロパティベーステスト）拡張
このプロジェクトにプロパティベーステストのルールを適用しますか？

A) はい — すべてのPBTルールをブロッキング制約として適用する（ビジネスロジック、データ変換、シリアライゼーション、状態を持つコンポーネントを含むプロジェクトに推奨）
B) 部分的 — 純粋関数とシリアライゼーションのラウンドトリップにのみPBTルールを適用する（アルゴリズムの複雑さが限定されているプロジェクトに適切）
C) いいえ — すべてのPBTルールをスキップする（シンプルなCRUDアプリ、UIのみのプロジェクト、重要なビジネスロジックのない薄い統合レイヤーに適切）
X) Other (please describe after [Answer]: tag below)

[Answer]: B
