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

# 副作用

`useEffect` と関数形式の ref (ref コールバック) は、`src/core/effects` の汎用フックにだけ置く (lint: `effects/restrict-effect-hooks`・`effects/restrict-effects-directory`・`effects/restrict-ref-callbacks`。オブジェクトの `useRef` は対象外)。汎用フックはドメインを知らず、外部との同期 (購読と解除・反映と復元・開始と中断) だけをする。派生値とイベントへの応答は effect に書かない。

# 配置と動き

- 位置と動きは CSS の関係で宣言する。重ねる・寄せる・並べる・ずらす・追従する・比率は、grid の領域・`place-self`・`gap`・`translate`・anchor positioning・コンテナクエリ単位で書く。オフセットで置かない (lint: `layout/no-offset-positioning`。`popover` と `sticky` は対象外)。JS で寸法を読まない (lint: `layout/no-layout-reads`)。
- 動きは CSS 標準 (`transition`・`@starting-style`・`<ViewTransition>`) で書き、時間とイージングはトークンだけを使う。CSS で書けない、データで決まる動きだけを `<ViewTransition>` のコールバックで Web Animations API に書き、cleanup で止める。動きのために effect・ref コールバック・タイマーを使わない。
- 連続する操作 (連打・ドラッグ) は View Transition に載せない (前の遷移が打ち切られる)。外部の状態の更新を遷移に載せるときは、通知が `startTransition` の内側で起きるよう、書き込む側を包む。
- 遷移させる値は、両側で個数と種類を揃える (揃わないと補間されない)。
- 操作の結果で、操作した要素や周りの要素の位置を変えない。出し入れするものは、動かない並びとは別の場所に置く。

# イベント

React は DOM で泡立たないイベントも親に届ける。子孫が同じ種類のイベントを出しうる要素で自分の状態を扱うときは、`e.target === e.currentTarget` を確かめる。

# コメント

説明のコメントを書かない。意図は名前に、挙動の制約はテストの名前に入れる。名前と型で伝わらない入出力だけを `@example` のコードで書く (`// =>` の後は値だけ)。正規表現は名前付きの定数にし、受理する入力の例を `@example` で 3 つ付ける。例外は形式の仕様 (状態の codec の宣言など) と、lint・型検査のディレクティブ。グローバル skill `readable-code` があれば従う。

# 文言

画面に出る文字列は `src/messages/` にだけ書き、使う側は参照する (lint: `text/no-hardcoded-text`)。ファイルは領域ごとに分け、数や名前を含む文言は関数にする。利用者のデータは文言にしない。テストも文言を書かず `messages` から引き、利用者が書き換える文章の中身を固定しない。

- 名前は、説明の句より短い既存の日本語にする。造語をしない。
- 1 つの意味に 1 つの言葉を使い、`docs/ui-terms.md` にそろえる。設計上の名前を画面に出さない。
- 利用者から見た結果で言う。対の選択肢は結果で対にする。切り替えは今の状態か押したときの動作で、肯定形で名づける。足りない前提は、使えるようにする操作で言う。
- 見た目・ラベル・安全に試せる操作の結果で分かることを、文言で重ねない。利用者が次の操作を決めるのに使えない情報 (内部の理由・技術的な詳細) は出さない。
- 長い文章はパッケージの `.md` に書いて文字列として import し (`with { type: "text" }`)、変わる部分は型付きの差し込み口として、出せるものを全部用意する。

# 機能 (プラグイン)

機能はすべて契約 (`packages/contract`) で書き、抜け道を作らない。仕様と用語は `docs/rules-design.md`。

- 依存は契約と共通部品 (`packages/rule-kit`) にだけ向ける。機能どうしは、持ち主が 1 つで形を契約で 1 回だけ宣言した口 (ポート) で関わる。
- 状態を書けるのは持ち主だけ。他は操作を返し、連鎖は反応で書く。1 回の確定で起きたことの全体を、元に戻す 1 手にする。
- 競合は協力の種類ごとに決める。重なるものは適用順、許可は全員一致、同時に 1 つのものは選ぶ場所を 1 つ。前提は条件として宣言し、合わなければ理由を出して止め、他の設定を勝手に書き換えない。
- 待ちは状態として持ち、乱数は状態から決める。やり直しても同じ結果にする。
- 契約に語彙を足すときは、型・エンジンでの合成・画面での描画・それを使う機能とテストを同じ変更で揃える。どこからも使われない項目を契約に残さない。
- 機能は画面を部品で持たず、契約の語彙で宣言する。誘導・キー操作・つかむ・落とすも宣言にし、アプリは宣言を見て組み立てる。誘導は状態から導く純粋な関数と、描くだけの語彙に分ける。足りない語彙は契約に足す。
- 全体に効く出来事は、各状態の持ち主が宣言した関数をエンジンが呼ぶ。全体をまとめて知りたい側には、エンジンが集めた結果を口で出す。
- 何かが使えるための前提と、選ぶと要らなくなるものは、1 つの純粋な関数で導く。ツールチップ・確認・適用はその関数を共有し、同じ流れの操作は 1 か所にまとめて文言だけを変える。直すためだけのボタンは置かない。許すものを並べて宣言し、並んでいないもの (知らない新しいものを含む) は外す側に入れる。
- 機能に紐づく設定は、その機能のそばに出す。1 つしか選べないものの設定は、選ぶ場所に出す。
- 機能をやめるときは、それだけが使っていた語彙・部品・設定・テストの足場まで消し (残りは `knip`)、保存の形式に関われば版を上げる。

# 形式と設定

- データの形式は 1 か所で 1 回だけ宣言し、書く・読む・検証・型をそこから得る。往復の片側を手で書かない。状態の形式は `packages/contract/src/codec/` の部品で書き、語彙を足すときは codec と往復のテストを同じ変更で揃える。
- 型検査やエディタの前提と実行時の設定は、同じ宣言から得る。分かれるなら、実行時の出力を確かめるテストか手順を置く。型の宣言や設定を足したら、全ての `tsconfig.*.json` から見えるかを確かめ、新しい種類の import には実際の使い道かテストを付ける。

# テスト

外部のライブラリが要るブラウザの代役は `src/app/__tests__/domSupport.tsx` の 1 か所にまとめる。テストごとに差さない。

- テストは約束した振る舞いで書き、変わりうる作りに結びつけない。見た目・文言・並び・入れ子・部品の選び方を変えても、振る舞いが同じなら落ちないようにする。
- 要素は、利用者に見える役割と名前 (名前は `messages` から引く) で探す。名前で探せないものは、状態を表す `data-*` か `data-testid` で探す。クラス名・タグ名・入れ子の位置・アイコンの描き方・見た目のための属性では探さない。
- 期待する値は、宣言や `messages` から引く。添字や件数は、順序や数そのものが約束のときだけ書く。形式の版のような変わる数は、宣言から引く。
- 要素を探す・属性を読む処理は、名前の付いた小さな関数にして、テストの support の 1 か所に置く。
- 製品のコードに目印を足すときは、既にある状態の `data-*` と同じ形で部品の 1 か所に付け、テストのための分岐を作らない。

# スタイル

方針は `PRODUCT.md`、トークンと部品の意図は `DESIGN.md`。

- CSS Modules を部品の隣に置き (`Foo.module.css`、クラスは kebab-case、TS では camelCase で参照)、tailwind / daisyUI は使わない。型は `vp run typecheck` が検査する。`tsconfig.app.json` に `contentMappers` を書かない (tsgolint が読めない)。厳密な検査は `tsconfig.css.json`。
- 色・大きさ・余白・角丸・枠・影・フォーカスはトークン (`src/styles/tokens.css`) だけを使う。例外は表示するデータそのものの色と、レイアウトの境界。
- 操作部品は `src/core/ui/` から使う。生の要素に装飾せず、足りない見た目は部品に足す。ブラウザの既定の見た目は `src/styles/base.css` の 1 か所で消す。クラスの連結は `cx` だけ。状態は `aria-*`・`data-*` で表し、CSS で見分ける。
- 部品は、見ただけで何ができるかが分かるものを選ぶ (切り替えは切り替えと分かる形、つかめるものはつかめる形)。見て分かるものに、説明やホバーの飾りを重ねない。
- 選択肢を伴う決定は、選択肢を先に並べ、最後にその面でただ 1 つの主の操作 (文字付き) を置く。選択肢を主の操作と同じ見た目・同じ行に並べない。
- 強調には予算がある。目立つものは 1 画面に 1 つまで。色・影・太さ・模様は意味を運ぶときだけ使う。同じ役割・同じ状態は、全画面で同じ部品・同じ見た目にする。無効は一般的な無効の見た目で示し、透明度だけに頼らない。
- 共有される状態を書き換える入力は、確定したときだけ書き込む。選ぶ操作には取り消す操作を置き、片方しかできない状態を作らない。
- 操作と表示は、必要なときにだけ出す。押せないものは、押せない理由を利用者が知る必要があるかで分ける。何も変えない・対象がないなら、押せない状態で並べずに隠す。前提や上限が足りないなら、理由を示して残す。隠すものは置き場所を固定し、他の位置を動かさない。固定できない並びの途中にあるものは隠さない。
- 迷ったら、足すより減らす。盤面より弱く、静かな方を選ぶ。
