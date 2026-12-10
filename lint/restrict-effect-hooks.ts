import { defineRule } from "vite-plus/lint/plugins";

import { matchDirectory } from "./paths.ts";

const DEFAULT_HOOKS = ["useEffect", "useLayoutEffect", "useInsertionEffect"];

interface Options {
  directories?: string[];
  hooks?: string[];
}

// 構造的に必要な最小限の AST 型 (oxlint の型を全部は使わない)
interface AnyNode {
  type: string;
  parent?: AnyNode;
  [key: string]: unknown;
}

/**
 * useEffect 系フックを、指定ディレクトリ以外で使うことを禁止する。
 * 副作用の置き場所を抽象フックに限定し、コンポーネントやドメイン処理に effect が散らばるのを防ぐ。
 */
export const restrictEffectHooks = defineRule({
  meta: {
    messages: {
      outside:
        "{{hook}} は {{directories}} の抽象フックにだけ置く。既存の抽象フックを使うか、なければ抽象フックを足してそこから呼ぶ。",
    },
    schema: [
      {
        type: "object",
        properties: {
          directories: { type: "array", items: { type: "string" } },
          hooks: { type: "array", items: { type: "string" } },
          sources: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options & { sources?: string[] };
    const directories = options.directories ?? [];
    // ディレクトリ未指定のときは何も許可しない (全ファイルがエラー) より、設定漏れに気づける方を取る
    if (matchDirectory(context.filename, context.cwd, directories)) return {};

    const hooks = new Set(options.hooks ?? DEFAULT_HOOKS);
    const sources = new Set(options.sources ?? ["react"]);
    const label = directories.join(", ");
    // `import { useEffect as ue }` の ue → useEffect
    const namedLocals = new Map<string, string>();
    // `import React` / `import * as R` のローカル名
    const namespaceLocals = new Set<string>();

    const report = (node: unknown, hook: string) => {
      context.report({
        node: node as never,
        messageId: "outside",
        data: { hook, directories: label },
      });
    };

    return {
      ImportDeclaration(node) {
        const decl = node as unknown as AnyNode & {
          source: { value: string };
          specifiers: Array<
            AnyNode & { imported?: { name?: string; value?: string }; local: { name: string } }
          >;
        };
        if (!sources.has(decl.source.value)) return;
        for (const spec of decl.specifiers) {
          if (spec.type === "ImportSpecifier") {
            const imported = spec.imported?.name ?? spec.imported?.value ?? "";
            if (hooks.has(imported)) {
              namedLocals.set(spec.local.name, imported);
              report(spec, imported);
            }
          } else {
            namespaceLocals.add(spec.local.name);
          }
        }
      },
      // React.useEffect(...) や const f = React.useEffect のような参照
      MemberExpression(node) {
        const member = node as unknown as AnyNode & {
          object: AnyNode & { name?: string };
          property: AnyNode & { name?: string; value?: unknown };
          computed: boolean;
        };
        if (member.object.type !== "Identifier" || !namespaceLocals.has(member.object.name ?? "")) {
          return;
        }
        const name = member.computed
          ? typeof member.property.value === "string"
            ? member.property.value
            : undefined
          : member.property.name;
        if (name && hooks.has(name)) report(member, name);
      },
      // 別名・呼び出し・変数に入れて渡す、といった named import の使用箇所
      Identifier(node) {
        const id = node as unknown as AnyNode & { name: string };
        const hook = namedLocals.get(id.name);
        if (!hook) return;
        const parent = id.parent;
        if (!parent) return;
        // 宣言側 (import specifier) は import 位置で報告済み
        if (parent.type === "ImportSpecifier") return;
        // obj.useEffect や { useEffect: 1 } のキーは参照ではない
        if (parent.type === "MemberExpression" && parent.property === id && !parent.computed)
          return;
        if (
          parent.type === "Property" &&
          parent.key === id &&
          !parent.computed &&
          !parent.shorthand
        ) {
          return;
        }
        report(id, hook);
      },
    };
  },
});
