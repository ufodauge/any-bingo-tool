<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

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
- [ ] Run `vp run knip` to find unused files, exports and dependencies, and delete them.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# useEffect の置き場所

useEffect は `src/core/effects` の抽象フックにだけ置く (lint: `effects/restrict-effect-hooks`)。そこにはドメイン知識を持たない汎用フックだけを置き (`effects/restrict-effects-directory`)、具体的な処理は呼び出し側に書く。core/effects のフックは外部システムとの同期 (購読と解除、DOM への反映と復元、開始と中断) に限る。派生値の計算やイベントに対する処理は effect に書かない。関数形式の ref (ref コールバック) も cleanup を返せる抜け道なので同じ扱い (lint: `effects/restrict-ref-callbacks`。`useRef` のオブジェクト ref は対象外)。

# 配置

要素の位置は CSS の関係で宣言する: 重ねるのは grid の同じ領域 (`grid-area: 1 / 1`)、寄せるのは `place-self`、並べるのは grid / flex と `gap`、ずらすのは `translate`、追従するのは anchor positioning、比率はコンテナクエリ単位 (`cqw`)。`absolute` / `fixed` と `top` / `left` / `right` / `bottom` のオフセットで置かない (lint: `layout/no-offset-positioning`。`popover` の要素と `sticky` は対象外)。JS で寸法を読まない (`getBoundingClientRect`・`offsetWidth` など。lint: `layout/no-layout-reads`)。

# コメント

説明のコメントを書かない (JSDoc の文章・行コメント・TODO)。意図は名前に、挙動の制約はテストの名前に入れる。名前と型で伝わらない入出力だけを `@example` にコードで書く (`// =>` の後ろは値だけ)。正規表現は名前付きの定数にして、受理する入力 (置換・分割に使うものは一致する部分) の例を `@example` で 3 つ付ける。例外はバイナリ形式・ABI の仕様 (`src/core/state/codec.ts`・各プラグインの `def.ts` のセクション本体・`docs/wasm-plugin-abi.md` など) と、lint / 型検査のディレクティブ。グローバル skill `readable-code` があれば、それに従う。
