# User Stories — Story Plan & Questions

Project: GitHub Actions ワークフロー実行データ収集・分析 CLI ツール
Source: `requirements-analysis/requirements.md`, `practices-discovery/team-practices.md`

## Persona Development Approach

`requirements.md`は単一の対象範囲(単一リポジトリ、開発チーム自身が利用)
を前提としているため、単一の主要ペルソナ「CIメンテナ(このリポジトリの
GitHub Actionsワークフローを保守する開発者)」を軸に検討します。ただし
「レポートを見る人」と「収集コマンドを実行する人」を明確に分けるかは
質問で確認します。

## Story Format

標準フォーマット(As a [persona], I want [goal], so that [benefit])+
Given/When/Then形式の受け入れ基準(`phases/inception.md`のUser Stories
ガイドラインに準拠)。MoSCoW優先度(Must/Should/Could/Won't)を各ストーリー
に付与。INVEST基準に沿って独立してテスト可能な単位に分割します。

## Breakdown Approach Options

- By workflow(収集フロー / レポート閲覧フローで分割)— 案として採用予定
- By feature(FR1〜FR4の機能グループ単位)
- By persona(ペルソナが複数の場合)

---

## Q1. ペルソナは単一で十分か

「レポートを実行・生成する人」と「レポートを読んで判断する人」を
同一ペルソナとして扱ってよいですか?(要件では両方とも「開発チーム自身」)

A. はい、単一ペルソナ「CIメンテナ」で十分(実行者=読み手)
B. いいえ、「CLI実行者」と「レポート閲覧者(マネージャー等)」を分けたい
X. Other (please specify)

[Answer]: A

---

## Q2. ストーリーの分割方針

ストーリーはどの単位で分割しますか?

A. ワークフロー単位(初回収集/継続収集/レポート閲覧/空DB時の挙動)
B. 機能単位(データ収集/データ保存/レポート生成/CLI操作)
C. 両方の観点を併用(ワークフロー単位を主軸に、機能単位の補足を添える)
X. Other (please specify)

[Answer]: B

---

## Q3. ストーリーの粒度・件数感

Standard深度(5-8件程度が目安)を踏まえ、どの程度の粒度でストーリーを
作成しますか?

A. requirements.mdの各FRグループに対応する形で、5〜8件程度の粗めの
   ストーリーにまとめる
B. FR単位までブレイクダウンし、10件以上の細かいストーリーにする
X. Other (please specify)

[Answer]: A
