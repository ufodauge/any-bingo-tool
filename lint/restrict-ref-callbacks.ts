import { defineRule } from "vite-plus/lint/plugins";

import { matchDirectory } from "./paths.ts";

interface Options {
  directories?: string[];
}

interface AnyNode {
  type: string;
  [key: string]: unknown;
}

const isFunction = (node: AnyNode | null | undefined): boolean =>
  node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression";

// useCallback(...) / React.useCallback(...)
const isUseCallback = (node: AnyNode | null | undefined): boolean => {
  if (node?.type !== "CallExpression") return false;
  const callee = node.callee as AnyNode & { name?: string; property?: AnyNode & { name?: string } };
  if (callee.type === "Identifier") return callee.name === "useCallback";
  return callee.type === "MemberExpression" && callee.property?.name === "useCallback";
};

/**
 * 関数形式の ref (ref コールバック) を、指定ディレクトリ以外で書くことを禁止する。
 * React 19 では ref コールバックが cleanup を返せるので、useEffect と同じく DOM への命令的な処理の抜け道になる。
 * useRef のオブジェクト ref は DOM を触らないので対象外。
 */
export const restrictRefCallbacks = defineRule({
  meta: {
    messages: {
      outside:
        "ref コールバックは {{directories}} の抽象フックにだけ置く。DOM への命令的な処理は抽象フックに閉じ込め、コンポーネントはその戻り値を ref に渡す (useRef のオブジェクト ref は対象外)。",
    },
    schema: [
      {
        type: "object",
        properties: { directories: { type: "array", items: { type: "string" } } },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    const directories = options.directories ?? [];
    if (matchDirectory(context.filename, context.cwd, directories)) return {};

    const label = directories.join(", ");
    // 同じファイル内で「関数」に束縛された名前 (関数宣言は巻き上げられるので、判定は Program:exit で行う)
    const functionNames = new Set<string>();
    // ref={識別子} の参照 (後で束縛を引く)
    const identifierRefs: Array<{ node: AnyNode; name: string }> = [];

    return {
      VariableDeclarator(node) {
        const decl = node as unknown as AnyNode & {
          id: AnyNode & { name?: string };
          init?: AnyNode;
        };
        if (decl.id.type !== "Identifier" || !decl.id.name) return;
        if (isFunction(decl.init) || isUseCallback(decl.init)) functionNames.add(decl.id.name);
      },
      FunctionDeclaration(node) {
        const decl = node as unknown as AnyNode & { id?: { name: string } };
        if (decl.id) functionNames.add(decl.id.name);
      },
      JSXAttribute(node) {
        const attr = node as unknown as AnyNode & {
          name: AnyNode & { name?: string };
          value?: AnyNode & { expression?: AnyNode & { name?: string } };
        };
        if (attr.name.type !== "JSXIdentifier" || attr.name.name !== "ref") return;
        const expression = attr.value?.expression;
        if (attr.value?.type !== "JSXExpressionContainer" || !expression) return;
        if (isFunction(expression)) {
          context.report({
            node: expression as never,
            messageId: "outside",
            data: { directories: label },
          });
        } else if (expression.type === "Identifier" && expression.name) {
          identifierRefs.push({ node: expression, name: expression.name });
        }
      },
      "Program:exit"() {
        for (const { node, name } of identifierRefs) {
          if (!functionNames.has(name)) continue;
          context.report({
            node: node as never,
            messageId: "outside",
            data: { directories: label },
          });
        }
      },
    };
  },
});
