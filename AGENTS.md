<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Imports

Import `defineConfig` from `vite-plus` in `vite.config.ts`. Import test APIs from `vite-plus/test`, for example `import { describe, expect, it } from 'vite-plus/test'`, not from `vitest`. A single `vite-plus` install provides them.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# useEffect の置き場所

useEffect は `src/core/effects` の抽象フックにだけ置く (lint: `effects/restrict-effect-hooks`)。そこにはドメイン知識を持たない汎用フックだけを置き (`effects/restrict-effects-directory`)、具体的な処理は呼び出し側に書く。core/effects のフックは外部システムとの同期 (購読と解除、DOM への反映と復元、開始と中断) に限る。派生値の計算やイベントに対する処理は effect に書かない。関数形式の ref (ref コールバック) も cleanup を返せる抜け道なので同じ扱い (lint: `effects/restrict-ref-callbacks`。`useRef` のオブジェクト ref は対象外)。

# 配置

要素の位置は CSS の関係で宣言する: 重ねるのは grid の同じ領域 (`grid-area: 1 / 1`)、寄せるのは `place-self`、並べるのは grid / flex と `gap`、ずらすのは `translate`、追従するのは anchor positioning、比率はコンテナクエリ単位 (`cqw`)。`absolute` / `fixed` と `top` / `left` / `right` / `bottom` のオフセットで置かない (lint: `layout/no-offset-positioning`。`popover` の要素と `sticky` は対象外)。JS で寸法を読まない (`getBoundingClientRect`・`offsetWidth` など。lint: `layout/no-layout-reads`)。grid のトラックを遷移させるときは、両側の値の個数と種類を揃える (`minmax()` を含むトラックは補間されない)。

# 動き

動きは CSS 標準で宣言する: 状態の変化は `transition`、出現は `@starting-style`、要素の出入りと並べ替えは React の `<ViewTransition>` と `::view-transition-*(.class)`。時間とイージングはトークン (`--duration-*`・`--ease-*`) だけを使う。データで決まる向きや量のように CSS で書けない動きだけを、`<ViewTransition>` のコールバックで Web Animations API (`instance.new.animate(...)`) を使って書き、cleanup で cancel する。動きのために effect・ref コールバック・タイマーを使わない。連続した操作 (連打・ドラッグ) は View Transition に載せず、CSS の transition だけにする (遷移の間は画面がスナップショットに覆われ、次の遷移が前を打ち切るため)。外部の状態 (jotai など) の更新を遷移に載せるときは、購読者への通知が `startTransition` の内側で起きるよう、書き込みを呼ぶ側を包む。

# イベント

React は `toggle` のように DOM では泡立たないイベントも、親の `onToggle` などに届ける。子孫に同じ種類のイベントを出す要素 (popover を含むツールチップなど) を持つ要素で自分の状態を扱うときは、`e.target === e.currentTarget` を確かめる。

# コメント

説明のコメントを書かない (JSDoc の文章・行コメント・TODO)。意図は名前に、挙動の制約はテストの名前に入れる。名前と型で伝わらない入出力だけを `@example` にコードで書く (`// =>` の後ろは値だけ)。正規表現は名前付きの定数にして、受理する入力 (置換・分割に使うものは一致する部分) の例を `@example` で 3 つ付ける。例外はバイナリ形式・ABI の仕様 (`packages/engine/src/statusCodec.ts`・各プラグインの状態の codec 宣言など) と、lint / 型検査のディレクティブ。グローバル skill `readable-code` があれば、それに従う。

# 文言

画面に出る文字列 (JSX の文字・`aria-label`・`label`・`title`・`placeholder`・`alt`・定義の `label` など、日本語の文字列リテラル) は `src/messages/` にだけ書き、使う側は参照する (lint: `text/no-hardcoded-text`。テストは対象外)。ファイルは領域ごとに分ける (共通・画面・プラグインごと)。数や名前を含む文言は関数にする。ユーザーのデータ (チーム名・数値) は文言にしない。

- 用語: 1 つの意味に 1 つの言葉を使い、`docs/ui-terms.md` の表にそろえる。設計上の名前 (ポート・状態の名前など) を画面に出さない。
- 言い方: 利用者から見た結果で言う。対になる選択肢は結果 (置ける・置けない) で対にし、仕組みの動詞で対にしない。切り替えの名前は、今の状態か押したときの動作で書き、オン・オフは肯定形にする。足りない前提は、何をすれば使えるかを操作で言う。
- 長い説明の文章 (ルールの説明など) は、パッケージの `.md` に書いて文字列として import する (`with { type: "text" }`)。設定や状態で変わる部分は差し込み口として型付きで宣言し、使われるかに関係なく出せるものを全部用意する。
- テストは文言を書かず、`messages` から引く。利用者が書き換える文章 (`.md`) の中身をテストで固定しない。

# プラグイン

機能 (プラグイン) はすべて契約 (`packages/contract`) で書く。契約を通さない抜け道を作らない。仕様と用語は `docs/rules-design.md`。

- 依存の向き: プラグインのパッケージが依存してよいのは、契約と共通部品 (`packages/rule-kit`) だけ。他のプラグイン・アプリ・React・jotai に依存しない。プラグインどうしはポートで関わる。ポートの持ち主 (提供者) は 1 つだけで、形は契約で 1 回だけ宣言する。
- 状態: 書けるのは持ち主だけ。他のプラグインは操作を返し、持ち主がそれを適用する。連鎖は反応 (適用済みの操作を見て、次の操作を返す) で書く。1 回の確定で起きた操作と反応の全体を、元に戻す 1 手にする。
- 競合の決め方は、協力の種類ごとに決める。
  - 見た目は、適用順に重ねる。
  - 置けるかは、全員が許したときだけ通す。
  - 同時に 1 つしか成り立たないもの (配置・ルール) は、選べる場所を 1 つにする。
  - 前提の設定は条件として宣言する。合わなければ止めて理由を出し、他の設定を勝手に書き換えない。
- 待ちと乱数: GM の選択を待つ途中の処理は、状態として持つ。乱数は状態から決める。元に戻してやり直しても、同じ結果になるようにする。
- 画面: プラグインは React の部品を持たず、契約の画面の語彙で宣言する。足りない語彙は契約に足す。
- 案内: 画面の誘導 (段の並び・今の段・押せる操作) は、状態から導く純粋な関数と、描くだけの語彙に分ける。プラグインごとに画面を書かない。キー操作はノードに宣言として持たせ、購読する側は今出ているノードから引く。
- 全体に効く出来事: 全ての機能の状態に効く出来事 (リセット・色の削除・マスの移動など) は、状態の持ち主が宣言した関数をエンジンが呼ぶ形にそろえる。他の機能の状態をまとめて知りたい側には、エンジンが集めた結果を問い合わせ (ポート) で出す。
- 前提: 機能が使えるための前提 (必要な機能・設定) は、1 つの純粋な関数で導く。ツールチップ・確認のダイアログ・まとめて適用する処理は、その関数を共有する。同じ確認の流れを持つ操作は、状態・導出・適用を 1 か所にまとめ、変わるのは文言だけにする。直すためだけのボタンは、確認の流れにまとめられるなら置かない。
- 操作の宣言: つかめる対象・つかんだときの姿・落とせる先は、道具の宣言として持つ。アプリは宣言だけを見てドラッグを組み立てる。
- やめるとき: 機能をやめるときは、名前で全体を検索し、その機能だけが使っていた共有の部品 (codec・定数・部品・設定) まで消す (残りは `knip` で拾う)。保存の形式に関わるなら版を上げる。

# 形式

データの形式 (バイナリ・URL・保存の形) は 1 か所で 1 回だけ宣言し、書く側・読む側・検証・型をその宣言から得る。往復の片側だけを手で書かない。状態の形式は `packages/contract/src/codec/` の部品で宣言する。契約に語彙を足すときは、状態の codec と往復のテストを同じ変更で揃える。

型の検査やエディタが前提にする設定と、実行時 (ビルド) の設定は、同じ宣言から得る。2 か所に分かれるなら、実行時の出力を 1 度確かめるテストか手順を置く (例: CSS Modules の `localsConvention` は `tsconfig.css.json` と `vite.config.ts` の両方にある)。型の宣言や設定を足したら、全ての型検査の設定 (`tsconfig.*.json`) から見えるかを確かめる。新しい種類の import を足すときは、実際に 1 つ import する使い道かテストを同じ変更に含める。

# テスト

DOM のテストで外部のライブラリ (dnd-kit など) が必要とするブラウザの代役 (座標・Observer など) は、`src/app/__tests__/domSupport.tsx` の 1 か所にまとめる。テストごとに差さない。

# スタイル

方針は `PRODUCT.md`、トークンと部品の意図は `DESIGN.md`。

- スタイルは CSS Modules。コンポーネント `Foo.tsx` の隣に `Foo.module.css` を置く (ファイル名は `.module.css` で終わる)。クラス名は kebab-case で書き、TS では `styles.fooBar` で参照する (`localsConvention: camelCaseOnly`)。tailwind / daisyUI のクラスは使わない。
- 型は `vp run typecheck` (`tsc --runExternalCode`) が検査し、未定義のクラスの参照を型エラーにする。`vp check` の型検査 (tsgolint) は `contentMappers` を読めないので、`tsconfig.app.json` (`vp check` 用) に `contentMappers` を書かない。厳密な検査は `tsconfig.css.json`。
- 色・文字の大きさ・余白・角丸・枠・影・フォーカスは `src/styles/tokens.css` のカスタムプロパティだけを使う。生の色 (`#fff`・`oklch()`・`rgb()`) と生の px・rem を `tokens.css` の外に書かない (例外: 表示するデータそのものの色、レイアウトのコンテナクエリの境界)。
- 操作部品は `src/core/ui/` から使う。生の `<button>`・`<input>`・`<select>` に装飾しない。足りない見た目は画面側で上書きせず、部品に足す。
- ブラウザの既定の見た目を持つ要素 (`[popover]`・`<dialog>`・`<details>` など) の既定の枠・余白は、`src/styles/base.css` で 1 か所にまとめて消す。部品ごとに打ち消さない。
- クラス名の連結は `cx` だけ。状態は `aria-*` と `data-*` 属性で表し、CSS のセレクタで見分ける。
- 強調の予算: 1 画面に目立つものは 1 つまで。色は意味 (選択中・有効の状態、塗りのパレット、取り返しのつかない操作) を運ぶときだけ使い、装飾には使わない。影・ぼかし・太さ・バッジも同じ予算で数える。同じ役割の要素は全画面で同じ部品・同じ見た目にする。
- 状態の見え方: 同じ意味の状態は、全画面で 1 つの見た目にする。選ばれているものは地の塗りと色、選べないものは一般的な無効の見た目 (灰色の地・色抜き・弱め) で示し、透明度だけに頼らない。模様は意味のある印 (下書き・お邪魔など) のために取っておく。
- 入力と選択: URL に保存される状態を書き換える文字の入力は、確定したときだけ書き込む (1 文字ごとに書いてまとめる仕組みに頼らない)。選ぶ操作には、取り消す操作も置く。押せない状態や、片方の操作しかできない状態を作らない。
- 迷ったら、足すより減らす。盤面より弱く、静かな方を選ぶ。
