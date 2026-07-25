# Requirements Analysis — Interview Questions

Project: GitHub Actions ワークフロー実行データ収集・分析 CLI ツール
(TypeScript/Node.js, DuckDB保存, HTML/JSONレポート生成)
Scope: workshop (Standard depth, Minimal test strategy)

Answer using the `[Answer]:` tags below. Every question ends with an
"Other" escape option.

---

## Q1. 対象データの範囲

どのGitHub Actionsワークフロー実行データを収集しますか?

A. 単一リポジトリのワークフロー実行データ(リポジトリ名を指定して実行)
B. 複数リポジトリ(Organization配下の全リポジトリ、または指定リストの複数リポジトリ)
C. 単一リポジトリから開始し、後で複数リポジトリに拡張できる設計にする
X. Other (please specify)

[Answer]: A

---

## Q2. 収集する具体的なメトリクス・データ項目

収集・分析したいデータ項目は何ですか?(複数選択可)

A. ワークフロー実行時間(全体・ジョブ単位・ステップ単位)
B. 成功/失敗率、再実行(re-run)回数
C. 実行トリガー種別(push, pull_request, schedule等)ごとの傾向
D. コスト(billable minutes、ランナー種別ごとの使用時間)
X. Other (please specify)

[Answer]: A, B, C

---

## Q3. データ収集の実行方法・頻度

CLIツールはどのように実行されますか?

A. 手動実行のみ(ユーザーがコマンドを叩いた時にその時点までのデータを収集)
B. GitHub Actions自身のスケジュール実行(cron)で定期収集し、DuckDBに蓄積
C. 両方をサポート(手動でも定期実行でもOK)
X. Other (please specify)

[Answer]: A

---

## Q4. レポートの利用シーン・想定読み手

HTML/JSONレポートは誰が何のために見ますか?

A. 開発チーム自身がCI/CDのボトルネックや失敗傾向を把握するため
B. マネジメント層向けにCI/CDの健全性を可視化するため
C. 両方(開発チームは詳細分析、レポートのサマリーはマネジメント層にも共有)
X. Other (please specify)

[Answer]: A

---

## Q5. 認証・GitHub APIアクセス

GitHub APIへのアクセスはどのように認証しますか?(practices-discoveryで
「PATは環境変数または`gh auth`経由のみ」がMandatedルールとして採択済み)

A. Personal Access Token (PAT) を環境変数(`GITHUB_TOKEN`等)で渡す
B. `gh auth` (GitHub CLIの既存認証)を利用する
C. 両方をサポート(環境変数があれば優先、なければ`gh auth`にフォールバック)
X. Other (please specify)

[Answer]: A

---

## Q6. データ保持・再実行時の扱い

DuckDBに既存データがある状態で再実行した場合、どう扱いますか?

A. 差分のみ追加(既に取得済みのワークフロー実行はスキップ、新規分のみ追加)
B. 常に全件洗い替え(指定期間を毎回すべて再取得して上書き)
C. 全件保持し追加のみ(重複チェックなし、シンプルにappendのみ)
X. Other (please specify)

[Answer]: A

---

## Q7. 非機能要件・規模の目安

想定するデータ規模・パフォーマンス要件はありますか?

A. 小規模(数百〜数千件のワークフロー実行、個人/小チーム利用が前提。
   パフォーマンスは特に気にしない)
B. 中規模(数万件規模、レポート生成に多少時間がかかっても許容)
C. 特に規模の想定はなく、後続ステージ(NFR Requirements等)で詳細化する
X. Other (please specify)

[Answer]: A

---

## Q8. スコープ外(Out of Scope)の明確化

今回のワークショップ的な位置づけとして、明示的に対象外とする範囲は
ありますか?(複数選択可)

A. Webサーバー/ダッシュボードのホスティング(生成物はローカルの静的HTML/JSON
   ファイルのみで、常時稼働するサービスは対象外)
B. GitHub Actions以外のCI(CircleCI, Jenkins等)の対応
C. マルチユーザー向けの認証・権限管理機能
D. 特に対象外はない、全て今回スコープに含める
X. Other (please specify)

[Answer]: A, B, C

---

## Consolidated Summary Confirmation

- Q1 対象範囲: 単一リポジトリ
- Q2 メトリクス: 実行時間(全体/ジョブ/ステップ)、成功/失敗率・re-run回数、トリガー種別傾向
- Q3 実行方法: 手動実行のみ
- Q4 利用シーン: 開発チーム自身がボトルネック・失敗傾向把握のため
- Q5 認証: PATを環境変数(GITHUB_TOKEN等)で渡す
- Q6 再実行時の扱い: 差分のみ追加(既取得分はスキップ)
- Q7 規模: 小規模(数百〜数千件、パフォーマンス非重視)
- Q8 対象外: Webサーバー/ダッシュボードホスティング、GitHub Actions以外のCI対応、マルチユーザー認証・権限管理

prompt: "Does this all look correct before I generate the requirements artifact?"
options:
  - Looks correct: Generate the artifact from these answers
  - Request changes: Revise one or more answers before generation

[Answer]: Looks correct
