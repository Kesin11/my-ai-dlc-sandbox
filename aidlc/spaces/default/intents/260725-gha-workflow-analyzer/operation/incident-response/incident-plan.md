# インシデント対応計画 — GitHub Actions Workflow Run Analyzer CLI

> `operation/observability-setup/dashboards.md`、
> `operation/observability-setup/alarms.md`、
> `construction/cli-analyzer/nfr-design/reliability-design.md`、
> `construction/cli-analyzer/nfr-design/security-design.md` を参照。
> `deployment-architecture.md`は存在しない — `infrastructure-design`は
> 自己スキップした(クラウド/AWSインフラなしのため)。稼働中のサービスを
> 持たないローカル専用CLIには、AWS Incident Managerとの連携も存在しない。

## 立場: 正式なインシデント管理システムは存在しない

`alarms.md`ではすでに、本ツールにはページングもオンコールのローテーション
もないことが確立されている — 従来の意味での「宣言されたインシデント」
(顧客に影響を与えるサービス劣化がチームの対応を発動させるもの)は発生し
得ない。なぜなら、劣化しうる稼働中のサービス自体が存在しないためである
(`reliability-design.md`)。以下は、本プロジェクトにおけるその実質的な
等価物、すなわちツールが失敗した際に単独の開発者が行うことである。

## インシデント相当のフロー(単独開発者スコープ)

1. **検知:** CLI実行が非ゼロで終了する、または`report`が想定外の出力を
   生成する。終了コード(`dashboards.md`のゴールデンシグナル)がこれを検知
   する唯一のシグナルであり、これを独立して監視する仕組みは存在しない。
2. **診断:** 終了コード/メッセージを、`runbooks.md`の各`ExitCode`ごとの
   項目と照合する。
3. **復旧:** 該当するランブックの復旧手順に従う。文書化された各失敗モード
   はいずれも、直接リトライ可能である(`collect`のrun ID重複排除による
   冪等性のため安全)か、あるいはローカル環境の修正(認証情報、ディスク容量、
   ファイルロック)によって解決する。
4. **レビュー(任意、軽量):** 失敗が再発する場合、あるいはランブックが
   カバーしていないギャップが明らかになった場合は、それを記録する — これ
   は、正式なブレームレス・ポストモーテムのプロセス(それを招集するチーム
   自体が存在しない)ではなく、将来の`feedback-optimization`パスや新たな
   `requirements-analysis`サイクルへの自然な入力となる。

## RTO/RPO (Q4 = A: 未定義)

正式なRecovery Time Objective(目標復旧時間)やRecovery Point Objective
(目標復旧時点)は定義されない。`reliability-design.md`ではすでに、ローカル
のDuckDBファイルに対する自動バックアップ戦略を見送り、「ユーザー自身の
バックアップ/バージョン管理の裁量に委ねる」としている。これと整合的に:
復旧時間とデータの鮮度はエンドユーザー自身の関心事であり、本プロジェクトが
コミットする目標ではない。

- 参考情報(目標ではない): ローカルの`.duckdb`ファイルが失われた、または
  破損した場合、`collect`はGitHub自身のAPIに対してゼロから再実行できる —
  GitHub自体が元のワークフローrunデータを保持しているため、本ツールの
  ローカルストアは復元可能なキャッシュであり、システム・オブ・レコードでは
  ない。

## コミュニケーション手順 (Q2 = A: 対象外)

インシデントコミュニケーション手順は定義されない — 明示的な対象外の理由に
ついては`escalation-matrix.md`を参照(単独開発者向けツールであり、通知す
べきチームが存在しないため)。
