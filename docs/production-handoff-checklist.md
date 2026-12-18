# Production Handoff Checklist

## ロリポップの既存ドメインで公開する場合

- 公開ワークフローの手動実行で `package-lolipop` を選ぶと、本番URL用の成果物をCMS接続と各ページの検査付きで生成する。公開先への転送は行わない。
- GitHubの `lolipop` 環境に `LOLIPOP_FTPS` を登録する。値は `{"host":"FTPSサーバー","user":"FTP・WebDAVアカウント","password":"FTP・WebDAVパスワード"}` の形式。利用できるブランチは `main` に限定する。
- `stage-lolipop` で専用フォルダ `bassic-site-v2` に転送する。転送は証明書を検証するFTPSを使用し、新規・変更ファイルは読み戻して一致を確認する。旧サイトのルートやメール設定を切り替える操作とは別工程。
- 転送成功後、ロリポップの独自ドメイン設定 (`bassic.jp`) とサブドメイン設定 (`www.bassic.jp`) で公開フォルダを `bassic-site-v2` に変更する。主要ページ、画像、管理画面入口、旧URL、HTTPSを確認する。切り戻しは両方の公開フォルダ欄を元の値（今回の旧サイトは空欄）に戻す。DNSとメール設定は変更しない。
- 本番確認後、GitHubの `LOLIPOP_PUBLISH_ENABLED` を `true` にし、`admin-app/vercel.json` 内の公開先URLと外部連携に使うGitHubの `NEXT_PUBLIC_SITE_URL` を本番URLへ変更する。管理画面の公開操作から転送・本番表示まで確認する。転送は更新ファイルを順に置く方式で、リリース全体を一瞬で切り替える仕組みではない。

FTP接続元の制限を維持したまま初回公開する場合は、検査済みの成果物をロリポップ！FTPの管理画面から転送できる。`package-lolipop` の `github-pages` 成果物から `artifact.tar` を展開し、`CNAME` と `.nojekyll` を除いて専用フォルダへバイナリモードで置く。管理画面は1回の選択につき最大20ファイル。転送後はHTTP経由で実データを読み直し、成果物と照合してから公開フォルダを切り替える。

2026-11-10 の初回転送では、GitHubからのFTPS接続はログイン時に `530` で拒否された。既存のFTP接続元制限とSSHの無効設定を維持し、ロリポップ！FTPの管理画面から278ファイルを転送した。HTTPSで全件のSHA-256一致を確認した。自動転送が正常に実行できるまで `LOLIPOP_PUBLISH_ENABLED` は有効にしない。CMSでの保存と、本番サーバーへの反映を区別して確認する。

接続元制限を維持する自動更新では、`pull-lolipop` が検査済みの静的サイトを署名してGitHub Releasesに配置し、ロリポップのcronが取得する。署名の秘密鍵は `lolipop` 環境の `LOLIPOP_RELEASE_SIGNING_KEY` に置く。公開鍵と取得スクリプトはHTTPアクセスを拒否した `bassic-site-v2/.bassic-ops` に置く。cronと公開ドメインの `/_bassic-build.json` を確認してから `LOLIPOP_PULL_ENABLED=true` にする。通常実行では、このファイルが該当するGitHubの実行番号とコミットを返した時点で反映完了とする。

2026-11-10 に `LOLIPOP_PULL_ENABLED` を有効化した。管理画面と同じ `microcms_publish` を送り、[実行番号1144](https://github.com/Token08/bassic/actions/runs/42740258747) が本番で返ることを確認した。失敗時は実行ログの生成・署名・本番確認のうち失敗した段階を調べる。自動公開を停止する場合は `LOLIPOP_PULL_ENABLED` を無効にし、署名済みファイルの取得も止める必要があればロリポップの `Bassic site publish` を停止する。

ロリポップの `Bassic site publish` は5分ごとに `.bassic-ops/publish-php85.pl` を実行する。起動ファイルは [scripts/publish-php85.pl](../scripts/publish-php85.pl) を改行コード `LF`、属性 `700` で配置する。同じフォルダの `publish.php` をロリポップ提供の `/usr/local/bin/php8.5` で実行する。2026-12-12 の実測ではドメインのPHP設定を8.5に変更しても、PHPファイルの直接登録は7.4.33で稼働した。PHPの系列を変更するときは起動ファイルの実行パスを確認し、署名付きリリースの取り込みと本番の `/_bassic-build.json` の更新を確認する。[ロリポップのPHP実行パス](https://lolipop.jp/manual/hp/cgi/) [cron設定マニュアル](https://lolipop.jp/manual/user/cron/)

### HTTPSとセキュリティヘッダー

`bassic.jp` と `www.bassic.jp` の共通公開フォルダ直下に [ops/lolipop/.htaccess](../ops/lolipop/.htaccess) を配置する。静的配布物の対象外なので、サーバー移転時は既存設定と照合して別途反映する。`.bassic-ops` 内のアクセス拒否設定は維持する。HTTPは同じホストとパスのHTTPSに301転送し、HTTPSだけで7日間のHSTSを返す。サブドメイン全体への適用とpreloadは指定しない。

公開HTMLのスクリプトはビルド時のハッシュで制限する。未対応のインラインスクリプトでビルドが止まった場合は、生成元を確認する。専用管理画面はVercelのHTTPS転送とHSTSに加え、アクセスごとに新しいnonceを発行する。両方の配備完了後に `npm run check:https` を実行し、転送先・ヘッダー・スクリプト制限・未認証時の応答を確認する。この点検にログインは不要。

公開前から納品後までの確認リストです。納品先にはGitHubではなく、サイトURLと管理画面URLを渡す前提で整理しています。

## 1. 公開前に決めること

- ユーザーが開く本番URL: `https://www.bassic.jp/index.html`
- 検索エンジン向けの正規URL: `https://www.bassic.jp/`
- Googleビジネスプロフィールの公式サイトURL
- 通常営業時間とイベント日の通常営業開始時間
- 喫煙可否とイベント中の禁煙対応
- テーブル・チャージ
- 予約受付メールアドレス
- Instagram一覧表示に外部ウィジェットを使うかどうか
- FacebookイベントをGoogle Calendarへ反映する運用担当

## 2. microCMSで作ること

- `site-settings`
- `home`
- `hero-slides`
- `events`
- `menu`
- `drink-menu-sheets`
- `party-plans`
- `equipment-rental`
- `social-notices`
- `page-copy`
- `page-sections`
- `custom-sections`

詳しい項目は `docs/microcms-setup-checklist.md` を参照してください。初期入力の参考値は `docs/cms-sample-content-v1.json` にあります。

## 3. サイト側で設定する環境変数

公開サイト本体:

```env
MICROCMS_SERVICE_DOMAIN=
MICROCMS_API_KEY=
NEXT_PUBLIC_SITE_URL=https://www.bassic.jp
NEXT_PUBLIC_GOOGLE_MAPS_URL=
```

`NEXT_PUBLIC_SITE_URL` はURL確定前なら仮URLでも動きます。本番切り替え時に `https://www.bassic.jp` にします。
ユーザー向けの入口が `https://www.bassic.jp/index.html` でも、canonical、sitemap、OGP、JSON-LD、hreflang は `https://www.bassic.jp/` 基準に統一します。`/` と `/index.html` が別ページ扱いになると検索評価が分散するためです。

管理画面:

```env
NEXT_PUBLIC_PUBLIC_SITE_URL=https://www.bassic.jp/
ADMIN_GOOGLE_CLIENT_ID=
ADMIN_GOOGLE_CLIENT_SECRET=
ADMIN_GOOGLE_EMAIL=
ADMIN_GOOGLE_ORIGIN=https://bassic-admin.vercel.app
ADMIN_SESSION_SECRET=
```

`NEXT_PUBLIC_PUBLIC_SITE_URL` は管理画面の「公開サイトを開く」導線とSNS状態確認で使います。公開サイトの本番URLと揃えてください。
`admin-app/vercel.json` の `env` と `build.env` に `https://www.bassic.jp/` を指定します。この設定には公開URLだけを置き、認証情報は置きません。
公開サイトの `/admin/` は [専用管理画面](https://bassic-admin.vercel.app/) へ自動で移動します。移動先は `app/admin/page.tsx` に固定しています。
Google側で許可するリダイレクト先は `https://bassic-admin.vercel.app/api/login/google` です。`ADMIN_GOOGLE_EMAIL` には店舗用Gmailを1件だけ登録し、認証設定は管理アプリのサーバー側に限定します。

管理画面URL:

```text
確認用入口: https://token08.github.io/bassic/admin/
本番用入口: https://www.bassic.jp/admin/
専用管理画面: https://bassic-admin.vercel.app/ （Vercelで発行後に記入）
```

制作側が直接Vercelへデプロイする場合は、Vercelへログイン済みの状態で次を実行します。

```bash
npm run deploy:admin:prod
```

## 4. 公開前チェック

毎回実行するもの:

```bash
npm run check:handoff
```

`check:handoff` は、公開サイト、管理画面、リンク、本文、SEOの確認を納品前の順番でまとめて実行します。途中で止まった場合は、表示されたコマンドの内容を直してから再実行します。

内訳を個別に確認する場合:

```bash
npm run typecheck
npm run typecheck:admin-app
npm run check:admin-app
npm run build
npm run build:admin-app
npm run smoke:links
npm run smoke:content
npm run smoke:seo
```

本番microCMSの接続確認:

```bash
npm run smoke:cms
```

`smoke:cms` はmicroCMSのAPI IDや必須項目が合っているか確認します。microCMS未接続の場合はスキップします。納品前に管理画面を実運用へ移す時は、必ず本物のmicroCMS接続情報で一度通します。
テストCMSへの書き込みを伴う `smoke:handoff-rehearsal` は、隔離した環境で管理画面をビルドしてから実行します。`ADMIN_APP_URL` には未使用のローカルURL（例 `http://127.0.0.1:3001`）を指定し、`RUN_WRITE_REHEARSAL=true` を設定します。スクリプトが一時的なローカルサーバーを起動し、テスト用のGoogle認証済み状態で動作を確認します。

FacebookイベントをGoogle Calendarへ反映する前に実行するもの:

```bash
npm run sync:calendar:check
```

`sync:calendar:check` はGoogle Calendarへ書き込まず、同期予定のタイトル、日時、FacebookイベントURL、画像URLを確認します。警告が出た場合は同期せず、管理画面のイベント内容を直してから再実行します。

本番URLへ切り替える時は、`NEXT_PUBLIC_BASE_PATH` を空にしてからビルドします。仮URLの `https://token08.github.io/bassic/` で使う `/bassic` の設定が残っていると、本番URLのリンクや画像パスがずれます。
確認用公開では `NEXT_PUBLIC_NOINDEX=true` を使います。本番切り替え時は `false` に戻し、検索除外が残っていないことを確認します。Actions側でも同名Variablesを設定し、ビルドと検証で共通利用します。

```powershell
$env:NEXT_PUBLIC_SITE_URL="https://www.bassic.jp"
$env:NEXT_PUBLIC_NOINDEX="false"
Remove-Item Env:\NEXT_PUBLIC_BASE_PATH -ErrorAction SilentlyContinue
npm run build
npm run smoke:seo
npm run smoke:links
npm run smoke:content
```

## 5. 画面で見る場所

- TOP: ヒーロー画像、First Visit、営業情報カード、SNS欄、アクセス欄
- Events: Google Calendar、イベント説明、予約導線
- Menu: ドリンク画像スライダー、フードカード、画像モーダル
- Party: プラン、機材レンタル、詳細PDFリンク、Use Case
- Access: 背景画像、住所、営業時間、喫煙、Google Map
- スマホ: ハンバーガーメニュー、Language、下部固定CTA、H1のはみ出し

## 6. 公開後24時間以内に見ること

- スマホとPCで `https://www.bassic.jp/index.html` を開き、TOP、Events、Menu、Party、Accessへ移動できる
- スマホでハンバーガーメニュー、Language、下部固定CTA（電話、地図、Instagram、予約）が押せる
- Google Mapで `public bar Bassic.` を開き、公式サイトURL、住所、電話、営業時間がサイト表記と一致している
- 電話、Google Map、予約メール、Instagram、Facebook、X、オンラインストア、機材PDFリンクが開く
- Search Consoleで `https://www.bassic.jp/sitemap.xml` を送信し、インデックス登録状況を確認する
- 管理画面の「確認するページ」から公開ページを開き、再読み込み後に反映を確認できる

## 7. FacebookイベントからGoogle Calendarへ反映する時

1. 管理画面で「イベント」を開く
2. FacebookイベントURL（個別ページURL）を貼る
3. 「Facebookから読み取る」を押す
4. タイトル、画像、日付、STARTを確認する
5. 日付またはSTARTが取れない場合は手入力する
6. 管理画面の「Google Calendar反映依頼メモ」で「コピーする」を押し、依頼文に公開状態、イベント名、日付、START、END、FacebookイベントURL、画像URLが入ることを確認する
7. 依頼文の公開状態が「公開するON」になっていることを確認する
8. 公開してから `npm run sync:calendar:check` で同期内容を確認する
9. 依頼されたイベント名、または依頼メモのイベント名が確認結果の `summary` と一致していることを確認する
10. 確認結果の `description` 内にある `画像:` が本番URL、またはFacebookなどの外部URLになっていることを確認する
11. 問題なければ `npm run sync:calendar` を実行する

画像はGoogle Calendarの説明欄にURLとして入ります。月表示で大きく画像カードとして表示されることは保証しません。
警告が残っている場合、`sync:calendar:check` と本番同期は止まります。警告が出た時は管理画面のイベント内容を直してから、もう一度 `sync:calendar:check` を実行してください。

## 8. 納品先に渡すもの

- サイトURL
- 管理画面URL
- 管理画面ログイン情報
- 操作マニュアル: `docs/delivery-admin-manual.md`
- 更新できる項目一覧
- 困った時の連絡先

GitHub、Actions、APIキー、環境変数は制作側で管理します。納品先が普段触るのは管理画面だけにします。

## 9. 納品OKの判定

次をすべて確認できたら、納品可能と判断します。

- `npm run check:handoff` が通る。個別に確認する場合は、`npm run typecheck`、`npm run typecheck:admin-app`、`npm run build`、`npm run build:admin-app`、`npm run smoke:links`、`npm run smoke:content`、`npm run smoke:seo`、`npm run check:admin-app` が通る
- microCMS接続情報がある場合は、本物の接続情報で `npm run smoke:cms` が通る
- 本番はスタッフ画面で確認する。書き込みを伴う `npm run smoke:handoff-rehearsal` は隔離したテストCMSとローカル管理画面でのみ実行する
- 管理画面でイベント、メニュー、画像、SNSお知らせのうち最低1件ずつ保存と公開確認を行った
- 管理画面トップのページカード、または編集画面の「確認するページ」から、TOP / EVENT / MENU / PARTY / ACCESSをPCとスマホで確認した
- Google Map、電話、メール予約、Instagram、Online Store、PDF、Google Calendarの主要リンクが開く
- FacebookイベントをGoogle Calendarへ載せる運用担当と連絡先が引き渡しメモに書かれている
- 本番URLが未確定の場合は、確認用URLで納品し、本番URL確定後にURL設定を最終調整する前提を説明した
- 納品先へ渡す資料が `docs/delivery-admin-manual.md`、`docs/client-handoff-checklist.md`、`docs/client-handoff-sheet.md` の3つに絞られている

## 公開トラブル時の保守手順

1. 店舗から変更ページ、時刻、表示メッセージを受け取り、管理画面の公開結果を確認する。保存が成功していれば、重複登録を避けて「反映だけをやり直す」を使う。
2. GitHub Actions の Publish website と公開サイトの /_bassic-build.json を照合する。コミットと実行番号が一致したら、変更したページをスマホでも確認する。
3. 内容だけに誤りがある場合は、編集前の記録をもとに管理画面で値を戻して再公開する。公開コードに不具合がある場合は原因の変更を main で取り消し、公開ワークフローで再配信する。CMSの保存内容は別途確認する。
4. 管理画面の配布だけに問題がある場合は、Vercel の Production デプロイ履歴から直前に動作を確認した版に戻し、ログインと編集画面を確認する。
5. 店舗と保守側で共有する窓口は引き渡しメモに記録し、失敗時の連絡が届くことを確認する。共有窓口は店舗に確認中。
