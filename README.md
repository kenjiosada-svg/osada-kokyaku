# KAERO 顧客・案件管理（社内用）

顧客情報と案件の進み具合を1か所で管理するための社内ツールです。
設計は [docs/設計.md](docs/設計.md)、必要書類の一覧は [docs/必要書類.md](docs/必要書類.md) にあります。

## 研修中の注意
- ダミーデータだけで動いています。本物の顧客情報は入力しないでください
- 入力した内容は、そのブラウザ（localStorage）にだけ保存されます。画面下の「ダミーデータに戻す」で初期状態に戻せます

## 手元で動かす
```bash
npm install
npm run dev
```
ブラウザで http://localhost:3000 を開きます。

## Vercelで公開する
1. Vercelで「Add New → Project」から、このGitHubリポジトリを選ぶ
2. Framework Preset が「Next.js」になっていることを確認して「Deploy」
3. 環境変数は今のところ不要です（Supabase・Googleログインを入れるときに追加します）
