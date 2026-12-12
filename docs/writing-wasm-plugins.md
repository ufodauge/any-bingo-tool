# プラグインの作り方 (WebAssembly)

盤面に出す見た目や、マスをクリックしたときの動きを、WebAssembly の外部プラグインとして足せる。ここは作って読み込むまでの手順。ABI の仕様 (export の一覧・戻り値の意味) は [wasm-plugin-abi.md](./wasm-plugin-abi.md) にある。

## 流れ

1. 例のプロジェクトを写して、タグとラベルを変える。
2. ビルドして `.wasm` を作る。
3. `.wasm` を URL で公開し、設定の「外部プラグイン」に入れる。

## 1. 例を写して変える

[wasm-plugins/example](../wasm-plugins/example) は MoonBit のプロジェクト。マークしたマスに輪を付ける「チェック」プラグインで、プラグインに必要な最小のものが入っている。

- `src/plugin.mbt`: export する関数と定数。変えるのは主に次の 3 つ。
  - `TAG`: 64 から 127。読み込む他のプラグインと重ならない値にする。
  - `label`: 設定の一覧に出る名前 (UTF-8 の 1 から 64 バイト)。
  - `decorate` と `on_tile`: マスの見た目と、クリックしたときの状態の変え方。
- `src/moon.pkg`: export する関数の一覧と、メモリの名前 (`memory`)。関数を足したら、ここにも足す。
- `src/bitset.mbt`: 状態をビット列で持つ部品。状態の形が違うなら置き換える。

守ること。

- import を持たないモジュールにする。`println` などホストの関数を呼ぶと、読み込みが拒否される。
- ターゲットは `wasm` (線形メモリ)。`wasm-gc` では動かない。
- 状態は `state_ptr` が指すバッファに、`state_capacity` (4096 バイトまで) の範囲で持つ。

## 2. ビルドする

[MoonBit](https://www.moonbitlang.com/download/) を入れて、次を実行する。

```sh
moon build --target wasm --release
```

できるのは `_build/wasm/release/build/` の下の `.wasm`。このリポジトリの例は、`pnpm plugin:build` でビルドして `public/plugins/example.wasm` に写す。テストは `pnpm plugin:test`。

MoonBit 以外でも、ABI を満たす `.wasm` なら読み込める。

## 3. URL で読み込む

1. `.wasm` を、ブラウザから取得できる URL に置く (CORS で、この画面のオリジンからの取得を許可しておく)。
2. 設定の「外部プラグイン」に URL を入れて追加する。
3. 一覧の状態アイコンが「読み込み済み」になれば、「機能」の一覧に現れる。オンにすると使える。

読み込めなかったときは、状態アイコンにポインタを当てると理由が出る。よくある理由は、`abi_version` が 1 でない、`tag` が範囲外か他のプラグインと重なる、import が残っている、の 3 つ。
