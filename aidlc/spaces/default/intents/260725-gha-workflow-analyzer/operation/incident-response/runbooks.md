# ランブック — GitHub Actions Workflow Run Analyzer CLI

> `operation/observability-setup/dashboards.md`、
> `operation/observability-setup/alarms.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md` を参照。本ステー
> ジが入力とする`deployment-architecture.md`は存在しない — `infrastructure-design`
> は自己スキップした(`application-design/services.md`のQ8 = Aによりクラウ
> ド/AWSインフラなし)。ローカル専用のCLIには、SSM Automationライブラリも
> AWS Incident Managerとの連携も存在しない。`alarms.md`ではすでに、ランブ
> ックを発動させるページング/オンコールのローテーションが存在しないことが
> 確立されている。以下は、単発のCLI実行が非ゼロで終了した際に開発者自身が
> 実施する手動の診断手順である。

## 立場: SSM Automationライブラリは存在しない

AWSアカウントも、SSM管理対象のインスタンスも、作成すべきオートメーション
ドキュメントも存在しない(`environment-inventory.md`: クラウド環境なし)。
以下の5つのランブック項目(Q1 = A: 既存の`ExitCode`/`CollectError`分類体系
に直接沿って構築し、新しい失敗モードは考案しない)は、ツール自身の終了
コードとstderrメッセージ(`dashboards.md`のゴールデンシグナル)を読み取る
ことで発動する、単純な手動手順である。

## ランブック: `ExitCode.Usage` (1)

- **発動条件:** 実行が使用方法エラーのメッセージとともに終了コード1で終了
  した。
- **原因:** CLI引数の欠落/不正な形式(例:`--repo`が未指定)であり、
  ネットワークやストレージへの呼び出しが行われる前に、`CliRunner`の
  ディスパッチ前バリデーション(BR15)によって捕捉されたもの。
- **復旧:** メッセージと`README.md`の使用方法セクションに従い、引数を修正
  して再実行する。状態は何も変更されていないため、即座に再実行して問題
  ない。

## ランブック: `ExitCode.ApiError` (2)

- **発動条件:** 実行が終了コード2で終了し、メッセージが認証またはAPIの
  失敗を示している。
- **原因:** (a) `AuthError` — `GITHUB_TOKEN`/`GH_TOKEN`が未設定、期限切れ、
  または必要なスコープを欠いている(`security-design.md`の認証情報の取り
  扱い)、あるいは(b) `RetryExhaustedError` — 一時的なネットワーク/429
  エラーが、組み込みのリトライ&バックオフの4回の試行全てを生き延びた
  (`reliability-design.md`)。
- **復旧:**
  1. 認証関連のメッセージの場合: `GITHUB_TOKEN`/`GH_TOKEN`が設定されており
     必要なスコープを持っていることを確認し(`gh`の認証情報ヘルパーを使用
     している場合は`gh auth status`)、再実行する。
  2. リトライ枯渇のメッセージの場合: 元となったGitHub APIの問題はおそらく
     一時的なもの(レート制限、短時間の障害)である — しばらく待ってから
     `collect`を再実行する。run IDによる重複排除(`findExistingRunIds`)に
     より冪等であるため、再実行は常に安全である。

## ランブック: `ExitCode.StorageError` (3)

- **発動条件:** 実行が終了コード3で終了し、メッセージがストレージの失敗を
  示している(例:「データベースファイルがロックされているか、アクセスで
  きない」)。
- **原因:** ローカルのDuckDBファイルが別のプロセスによってロックされてい
  る、ディレクトリが書き込み不可、またはディスクが満杯である
  (`reliability-design.md`の「ストレージ障害の取り扱い」)。
- **復旧:** 他のプロセス(このツール自体の同時実行も含む)がDuckDBファイル
  を開いたままにしていないことを確認し、ファイルのディレクトリに書き込み
  権限と空き容量があることを確認してから再実行する。ストレージ障害に対し
  ては自動的なリトライは行われない(リトライの対象範囲はAPI呼び出しのみ、
  `reliability-design.md`による)。

## ランブック: `ExitCode.ReportError` (4)

- **発動条件:** `report`実行中に終了コード4で終了した。
- **原因:** HTMLまたはJSONのレポートファイルのいずれかの書き込みに失敗した
  (例:出力先パスが書き込み不可、ディスクフル)— `CollectError`の
  `StorageError`バリアントは`ReportError`とは別物である
  (`code-summary.md`のReviewセクションで確認済み)。この終了コードはレポ
  ート生成に固有のものである。
- **復旧:** 出力先ディレクトリが書き込み可能で空き容量があることを確認し、
  `report`を再実行する — これはDuckDBファイルからすでに収集済みのデータを
  読み込むだけであり、`collect`の再実行を必要としない。

## ランブック: 空のストア

- **発動条件:** `report`で「空のストア」状態が発生する
  (`domain-entities.md`による`EmptyStoreError`)。
- **原因:** 対象リポジトリに対して`collect`が一度もデータを永続化する前に
  `report`が実行された。
- **復旧:** まず`collect --repo <owner/repo>`を実行し、その後`report`を
  実行する。

## 本プロジェクトが意図的に追加しないもの (Q1 = A, Q3 = A)

- 既存の`ExitCode`/`CollectError`分類体系の外にある失敗モード(例:仮説上
  のDuckDBファイル破損シナリオ)に対するランブック項目 — Q1により、
  ランブックはコードが実際に列挙している範囲に留めることが決定された。
- 既存のリトライ/バックオフを超える新しい自動化された復旧手段は追加しない
  — Q3により、既存の仕組みで十分であると決定された。上記のランブック項目
  はいずれも、開発者自身が実行する手動手順である。
