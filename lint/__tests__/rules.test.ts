import { RuleTester } from "vite-plus/lint/plugins-dev";
import { describe, it } from "vite-plus/test";

import { restrictEffectHooks } from "#lint/restrict-effect-hooks.ts";
import { restrictEffectsDirectory } from "#lint/restrict-effects-directory.ts";
import { restrictRefCallbacks } from "#lint/restrict-ref-callbacks.ts";

RuleTester.describe = describe;
RuleTester.it = it;

const options = [{ directories: ["src/core/effects"] }];
const inEffects = "/repo/src/core/effects/useFoo.ts";
const outside = "/repo/src/features/Foo.tsx";

const tester = new RuleTester({
  cwd: "/repo",
  languageOptions: { sourceType: "module" },
});

tester.run("restrict-effect-hooks", restrictEffectHooks as never, {
  valid: [
    {
      code: 'import { useEffect } from "react"; useEffect(() => {});',
      filename: inEffects,
      options,
    },
    {
      name: "Windows の絶対パス",
      code: 'import { useEffect } from "react"; useEffect(() => {});',
      filename: "C:\\repo\\src\\core\\effects\\useFoo.ts",
      options,
    },
    {
      name: "相対パス",
      code: 'import { useEffect } from "react"; useEffect(() => {});',
      filename: "src/core/effects/sub/useFoo.ts",
      options,
    },
    { code: 'import { useState } from "react"; useState(0);', filename: outside, options },
    {
      name: "react 以外の useEffect は対象外",
      code: 'import { useEffect } from "./mine"; useEffect();',
      filename: outside,
      options,
    },
    {
      name: "react 以外の useEffect は対象外",
      code: "obj.useEffect(); const o = { useEffect: 1 };",
      filename: outside,
      options,
    },
    {
      name: "ディレクトリを変えれば別の場所で許可される",
      code: 'import { useEffect } from "react";',
      filename: "/repo/src/hooks/useX.ts",
      options: [{ directories: ["src/hooks"] }],
    },
    {
      name: "hooks を絞ったとき、対象外のフックは通る",
      code: 'import { useLayoutEffect } from "react";',
      filename: outside,
      options: [{ directories: ["src/core/effects"], hooks: ["useEffect"] }],
    },
  ],
  invalid: [
    {
      code: 'import { useEffect } from "react";',
      filename: outside,
      options,
      errors: [{ messageId: "outside" }],
    },
    {
      name: "import + 呼び出しの両方",
      code: 'import { useEffect } from "react"; useEffect(() => {}, []);',
      filename: outside,
      options,
      errors: 2,
    },
    {
      name: "別ディレクトリへの誤爆 (前方一致) は許可されない",
      code: 'import { useEffect } from "react";',
      filename: "/repo/src/core/effectsXxx/useFoo.ts",
      options,
      errors: 1,
    },
    {
      code: 'import { useEffect } from "react";',
      filename: "/repo/src/core/effects-old/useFoo.ts",
      options,
      errors: 1,
    },
    {
      name: "別名",
      code: 'import { useEffect as ue } from "react"; ue(() => {});',
      filename: outside,
      options,
      errors: 2,
    },
    {
      name: "参照を変数に入れて渡す",
      code: 'import { useEffect } from "react"; const f = useEffect; run(useEffect);',
      filename: outside,
      options,
      errors: 3,
    },
    {
      name: "メンバアクセス",
      code: 'import React from "react"; React.useEffect(() => {});',
      filename: outside,
      options,
      errors: [{ messageId: "outside" }],
    },
    {
      code: 'import * as R from "react"; const f = R.useLayoutEffect;',
      filename: outside,
      options,
      errors: 1,
    },
    {
      code: 'import { useInsertionEffect } from "react";',
      filename: outside,
      options,
      errors: 1,
    },
    {
      name: "hooks オプションの指定",
      code: 'import { useFoo } from "react";',
      filename: outside,
      options: [{ directories: ["src/core/effects"], hooks: ["useFoo"] }],
      errors: 1,
    },
    {
      name: "相対パスのファイル名",
      code: 'import { useEffect } from "react";',
      filename: "src/features/Foo.tsx",
      options,
      errors: 1,
    },
    {
      name: "別のディレクトリ指定",
      code: 'import { useEffect } from "react";',
      filename: inEffects,
      options: [{ directories: ["src/hooks"] }],
      errors: 1,
    },
  ],
});

tester.run("restrict-effects-directory", restrictEffectsDirectory as never, {
  valid: [
    {
      code: 'import { useEffect } from "react"; export const useFoo = () => { useEffect(() => {}); };',
      filename: inEffects,
      options,
    },
    { code: "export function useFoo() {}", filename: inEffects, options },
    { code: 'import { x } from "./other"; export const useFoo = x;', filename: inEffects, options },
    {
      code: 'import { x } from "./sub/other"; export { x as useX };',
      filename: inEffects,
      options,
    },
    { code: "export type Foo = string; export interface Bar {}", filename: inEffects, options },
    {
      code: 'import type { ReactNode } from "react"; export type { ReactNode };',
      filename: inEffects,
      options,
    },
    { code: "const useFoo = () => {}; export default useFoo;", filename: inEffects, options },
    {
      name: "対象ディレクトリ外は検査しない",
      code: 'import { atom } from "jotai"; export const A = atom(0);',
      filename: outside,
      options,
    },
    {
      code: 'import { atom } from "jotai"; export const A = atom(0);',
      filename: "/repo/src/core/effectsXxx/a.ts",
      options,
    },
    {
      name: "allowedImports を変更",
      code: 'import { x } from "lodash-es/debounce"; export const useX = x;',
      filename: inEffects,
      options: [{ directories: ["src/core/effects"], allowedImports: ["react", "lodash-es"] }],
    },
    {
      name: "別名の import がディレクトリ内を指す",
      code: 'import { x } from "#/core/effects/sub/other.ts"; export const useX = x;',
      filename: inEffects,
      options: [{ directories: ["src/core/effects"], aliases: { "#/": "src/" } }],
    },
    {
      name: "ディレクトリを変えたケース",
      code: 'import { x } from "./a"; export const useX = x;',
      filename: "/repo/src/hooks/useX.ts",
      options: [{ directories: ["src/hooks"] }],
    },
  ],
  invalid: [
    {
      name: "別名の import がディレクトリ外を指す",
      code: 'import { x } from "#/core/effects/../state/x.ts";',
      filename: inEffects,
      options: [{ directories: ["src/core/effects"], aliases: { "#/": "src/" } }],
      errors: [{ messageId: "forbiddenImport" }],
    },
    {
      code: 'import { atom } from "jotai";',
      filename: inEffects,
      options,
      errors: [{ messageId: "forbiddenImport" }],
    },
    {
      code: 'import type { Atom } from "jotai";',
      filename: inEffects,
      options,
      errors: [{ messageId: "forbiddenImport" }],
    },
    {
      code: 'import { x } from "../state";',
      filename: inEffects,
      options,
      errors: [{ messageId: "forbiddenImport" }],
    },
    {
      code: 'import { x } from "../../features/foo";',
      filename: inEffects,
      options,
      errors: 1,
    },
    {
      name: "サブディレクトリのファイルから見た ../ は、ディレクトリ内なら許可・外なら禁止",
      code: 'import { x } from "../../out";',
      filename: "/repo/src/core/effects/sub/useX.ts",
      options,
      errors: 1,
    },
    {
      code: 'export * from "jotai";',
      filename: inEffects,
      options,
      errors: 1,
    },
    {
      code: 'export { a } from "../other";',
      filename: inEffects,
      options: [{ directories: ["src/core/effects"] }],
      errors: [{ messageId: "forbiddenImport" }, { messageId: "forbiddenExport" }],
    },
    {
      name: "allowedImports を狭める",
      code: 'import { useState } from "react";',
      filename: inEffects,
      options: [{ directories: ["src/core/effects"], allowedImports: [] }],
      errors: 1,
    },
    {
      code: "export const FOO = 1;",
      filename: inEffects,
      options,
      errors: [{ messageId: "forbiddenExport" }],
    },
    { code: "export const user = 1;", filename: inEffects, options, errors: 1 },
    { code: "export function Component() {}", filename: inEffects, options, errors: 1 },
    { code: "export class Store {}", filename: inEffects, options, errors: 1 },
    { code: "export enum E { A }", filename: inEffects, options, errors: 1 },
    { code: "const a = 1; export { a };", filename: inEffects, options, errors: 1 },
    { code: "export default function Foo() {}", filename: inEffects, options, errors: 1 },
    { code: "export default {};", filename: inEffects, options, errors: 1 },
    { code: "export const { a } = obj;", filename: inEffects, options, errors: 1 },
    {
      name: "ディレクトリを変えたケース",
      code: 'import { atom } from "jotai";',
      filename: "/repo/src/hooks/useX.ts",
      options: [{ directories: ["src/hooks"] }],
      errors: 1,
    },
    {
      name: "相対パスのファイル名",
      code: 'import { atom } from "jotai";',
      filename: "src/core/effects/useX.ts",
      options,
      errors: 1,
    },
  ],
});

const jsxTester = new RuleTester({
  cwd: "/repo",
  languageOptions: { sourceType: "module", parserOptions: { lang: "tsx" } },
});

jsxTester.run("restrict-ref-callbacks", restrictRefCallbacks as never, {
  valid: [
    {
      name: "effects ディレクトリ内なら許可",
      code: "const a = <input ref={(el) => {}} />;",
      filename: "/repo/src/core/effects/useFoo.tsx",
      options,
    },
    {
      name: "useRef のオブジェクト ref は対象外",
      code: 'import { useRef } from "react"; const r = useRef(null); const a = <input ref={r} />;',
      filename: outside,
      options,
    },
    {
      name: "束縛を追えない識別子 (props / import / 引数) は通す",
      code: "const a = (p) => <input ref={p.ref} />;",
      filename: outside,
      options,
    },
    {
      name: "束縛を追えない識別子 (props / import / 引数) は通す",
      code: 'import { r } from "./r"; const a = <input ref={r} />;',
      filename: outside,
      options,
    },
    {
      name: "束縛を追えない識別子 (props / import / 引数) は通す",
      code: "const a = (r) => <input ref={r} />;",
      filename: outside,
      options,
    },
    {
      name: "ref 以外の属性は対象外",
      code: "const a = <input onChange={(e) => {}} />;",
      filename: outside,
      options,
    },
  ],
  invalid: [
    {
      code: "const a = <input ref={(el) => {}} />;",
      filename: outside,
      options,
      errors: [{ messageId: "outside" }],
    },
    {
      code: "const a = <input ref={function (el) {}} />;",
      filename: outside,
      options,
      errors: 1,
    },
    {
      code: "const f = (el) => {}; const a = <input ref={f} />;",
      filename: outside,
      options,
      errors: 1,
    },
    {
      name: "関数宣言は巻き上げられる",
      code: "const a = <input ref={f} />; function f(el) {}",
      filename: outside,
      options,
      errors: 1,
    },
    {
      code: 'import { useCallback } from "react"; const f = useCallback((el) => {}, []); const a = <input ref={f} />;',
      filename: outside,
      options,
      errors: 1,
    },
  ],
});
