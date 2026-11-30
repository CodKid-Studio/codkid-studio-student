# CodKid Studio — 生徒アプリ

このリポジトリは CodKid Studio の生徒アプリです（scratch-editor のフォーク）。
仕様は [docs/student-app-spec.md](docs/student-app-spec.md)、開発の手順は [CLAUDE.md](CLAUDE.md) にあります。
このセクションの下は、アップストリームの README です。

## 生徒アプリの試し方

### 起動する

リポジトリのルートで、次の 3 行を実行します。

```sh
nvm use
npm run build:deps
npm start
```

- `nvm use`：`.nvmrc` の Node に切り替えます。
- `npm run build:deps`：インストール後に一度だけ実行します。svg-renderer / render / vm を変えたときも実行します。
- `npm start`：開発サーバーを http://localhost:8601 で起動します。止めるときは Ctrl+C を押します。

生徒アプリは `student.html` です。`index.html` はアップストリームの画面のままです。

> コマンドの後ろにコメント（`# …`）を付けて貼り付けないでください。macOS の zsh では、`#` 以降も
> コマンドの引数として渡され、ビルドが失敗します。
>
> `npm start` で `EADDRINUSE`（ポート 8601 が使用中）になるときは、別の開発サーバーがすでに動いています。
> そのサーバーを止めるか、`PORT=8602 npm start` のように別のポートで起動してください。

### Mac のブラウザで試す（モック API）

<http://localhost:8601/student.html?codkidMock=1&tenant=demo>

`?codkidMock=1` を付けると、アプリ内のモック API を使います（開発ビルドだけ）。
テスト用ログインは次のとおりです（データは `packages/scratch-gui/src/codkid/api/mock/fixtures.js`）。

| 生徒 | クラス | 絵キー | 確認できること |
|---|---|---|---|
| Aiko | Class 3A | star → fish → sun | 通常のログインとレッスン |
| Ben | Class 3A | apple → rocket → moon | 別の生徒の作品が混ざらないこと |
| Chloe | Class 3A | cat → dog → ball | 通常のログイン |
| Leo | Class 3A | — | ロック（「Please ask your teacher.」） |
| Mia | Class 3B | tree → flower → car | レッスン未開始（「Wait for your teacher.」） |

確認の流れ（例）：

1. Aiko で、わざと違う絵キーを入れます。カードが揺れて「Not this key. Try again!」が出ます。
2. 正しい絵キーでログインします。ブロックはレッスン用のものだけになり、「Lesson」カテゴリに先生ブロック（Walk など）が出ます。
3. ステップカードの Next / Back を押します。上部の点（ステップの位置）が進みます。
4. ブロックを置きます。約 3 秒後に保存状態が「Saved」になります。ページを再読み込みしても、作品と同じステップが戻ります。
5. オフラインを試します。開発者ツールの Network を「Offline」にして変更すると「Saved on this iPad」になります。Online に戻すと自動で送られます。
6. 数字やテキストの入力をタップすると、テンキーやワードピッカーが出ます。
   - タッチ操作のときだけ出ます。Mac では開発者ツールのデバイスモード（iPad）で試してください。
   - 「Type it」を押すと通常のキーボード入力になります。
7. My saves で保存履歴を見て、Log out でログイン画面に戻ります。

QR カードと同じ動きは、次の URL で試せます。クラスと名前が選ばれた状態で開きます。

<http://localhost:8601/student.html?codkidMock=1&tenant=demo&class=c3a00000-0000-4000-8000-000000000001&student=a1000000-0000-4000-8000-000000000002>

モックのデータを最初の状態に戻すには、ブラウザのコンソールで `codkidMockServer.reset()` を実行します。

### iPad で試す（Mac と同じ Wi-Fi）

iPad の Safari で `http://<MacのIPアドレス>:8601/student.html?codkidMock=1&tenant=demo` を開きます。
Mac の IP アドレスは `ipconfig getifaddr en0` で確認できます（ネットワークが変わると変わります）。

- iPad では本物の API は使えません。API 側が `http://localhost:8601` からの通信しか許可していない（CORS）ためです。iPad ではモックを使ってください（[docs/api-requests.md](docs/api-requests.md) の R-7）。
- アプリ内の「Scan card」はカメラを使いますが、カメラは HTTPS でないと動きません。HTTP で試すときは、iPad 標準のカメラアプリで QR を読んでください。

### 本物のローカル API で試す（Mac のみ）

<http://localhost:8601/student.html?tenant=demo>

API の URL は `packages/scratch-gui/static/codkid-config.json` で設定します（初期値は `http://localhost:3000`）。
ログインには、プラットフォーム側で登録したデモ生徒の絵キーが必要です。

### 自動テスト

ユニットテスト（jest）：

```sh
cd packages/scratch-gui && npm run test:unit
```

ブラウザテスト（Chromium と WebKit、iPad 横向き、モック API）。リポジトリのルートで実行します。
1 行目のブラウザのインストールは初回だけです。

```sh
npx playwright install chromium webkit
npm run test:e2e
```

本物の API でのログインも試すときは、デモ生徒の絵キーを渡します。

```sh
CODKID_SMOKE_PICTURES=cat,dog,sun npm run test:e2e -- smoke
```

本物の API のスモークテストは、`http://localhost:3000` が動いていないときは自動でスキップされます。

---

# scratch-editor: The Scratch Editor Monorepo

If you'd like to use Scratch, please visit the [Scratch website](https://scratch.mit.edu/). You can build your own
Scratch project by pressing "Create" on that website or by visiting <https://scratch.mit.edu/projects/editor/>.

This is a source code repository for the packages that make up the Scratch editor and a few additional support
packages. Use this if you'd like to learn about how the Scratch editor works or to contribute to its development.

## What's in this repository?

The `packages` directory in this repository contains:

- `scratch-gui` provides the buttons, menus, and other elements that you interact with when creating and editing a
  project. It's also the "glue" that brings most of the other modules together at runtime.
- `scratch-render` draws backdrops, sprites, and clones on the stage.
- `scratch-svg-renderer` processes SVG (vector) images for use with Scratch projects.
- `scratch-vm` is the virtual machine that runs Scratch projects.

_Please add to this list as more packages are migrated to the monorepo._

Each package has its own `README.md` file with more information about that package.

## Monorepo migration

### What's going on?

We're migrating the Scratch editor packages into this monorepo. This will allow us to manage all the packages that
make up the Scratch editor in one place, making  it easier to manage dependencies and make changes that affect
multiple packages.

### Why are there only a few packages in this repo?

We're migrating packages in stages. The current plan, which is subject to change, has us migrating repositories in
four batches. We plan to complete the migration within 2025.

### What will happen to the existing repositories?

The existing repositories will be archived and made read-only. Those repositories contain valuable work and
information, including but not limited to issues and pull requests. We plan to keep that information available for
reference, and to selectively migrate it to this new repository.

## Thank you!

Scratch would not be what it is today without help from the global community of Scratchers and open-source
contributors. Thank you for your contributions and support. _[Scratch on!](https://scratch.mit.edu/projects/65347738/fullscreen/)_

## Donate

We provide [Scratch](https://scratch.mit.edu) free of charge, and want to keep it that way! Please consider making a
[donation](https://secure.donationpay.org/scratchfoundation/) to support our continued engineering, design, community,
and resource development efforts. Donations of any size are appreciated. Thank you!
