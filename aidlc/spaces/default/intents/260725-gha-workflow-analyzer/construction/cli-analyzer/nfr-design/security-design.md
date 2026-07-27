# セキュリティ設計 — Unit: cli-analyzer

> ソース: `nfr-design-questions.md` Q2 (= A)。
> `nfr-requirements/security-requirements.md`、
> `functional-design/business-rules.md` (BR4) を参照。

## 認証情報の取り扱いの実装 (Q2 = A)

`security-requirements.md`の「環境変数のみ、決してログに出力しない」
という要件を実現する具体的なパターン:

1. `Collector.collectRuns`はメソッド呼び出しの開始時に一度だけ、
   `process.env.GITHUB_TOKEN`（またはフォールバックとして`GH_TOKEN`）を
   読み取り、その呼び出しにスコープされたローカル変数に格納する。
2. そのローカル変数は`@octokit`クライアントのコンストラクタにのみ渡される
   （`components.md`の「`@octokit`をインポートできる唯一のコンポーネント」
   という境界に従い、`Collector`がこれを使用できる唯一の場所） —
   `onProgress`には決して渡さず、`console.log`/`console.error`に渡す
   いかなる文字列にも補間せず、`CollectError`のいかなるバリアントの
   メッセージフィールドにも含めない。
3. すべての`CollectError`のバリアント（`AuthError`、`RetryExhaustedError`、
   `UsageError`、`StorageError` — 最後のものは`domain-entities.md`の
   拡張による）は、障害カテゴリを名指しする固定のメッセージテンプレートから
   構築される（例: `"Authentication failed: check GITHUB_TOKEN is
   set and has required scopes"`） — 一部のGitHub APIエラーレスポンスで
   トークンをそのままエコーバックしてしまう可能性がある生のHTTPレスポンス
   ボディやリクエストヘッダーは決して使用しない。
4. 多層防御としての出力スクラバーは追加しない（Q2 選択肢Bは不採用） —
   ステップ3がすでに構造的に、トークンがメッセージテンプレートの補間に
   到達することを防いでいるため、事後的な正規表現によるキャッチオールに
   頼るよりも、これは不要な複雑さと判断した。

## この設計が追加しないもの

- DuckDBファイルの保存時暗号化なし（そのための要件がない。
  `security-requirements.md`のQ3 = Aで追加のファイルパーミッション要件を
  不採用としている）。
- `commander`自体の引数パースと`CliRunner`の既存の使用エラーによる
  フェイルファストパス（BR15）を超える入力検証なし — 追加の信頼できない
  入力サーフェスは存在しない（HTTPエンドポイントなし、CLI自体の
  owner/repo文字列を超えるユーザー提供ファイルのパースなし）。
- CSRF/XSS対策なし — 該当しない。HTMLレポートは静的でローカル生成された
  ファイルであり、サーバー、Cookie、ユーザーセッションを持たない。
- 監査ログシステムなし — `security-requirements.md`とこのプロジェクトの
  ローカル専用デプロイモデルに従い対象外。

## コンプライアンス統制（再掲）

- 依存関係の脆弱性スキャン（Dependabotアラート） — `ci-pipeline`で
  組み込まれる。ここでは設計しない。
- テストフィクスチャは`project.md`のForbiddenセクションに従い、
  明らかに偽とわかるプレースホルダートークン（`ghp_xxx_fake`）のみを
  使用する — コード生成/テストの慣習であり、ランタイムの設計要素ではない。
