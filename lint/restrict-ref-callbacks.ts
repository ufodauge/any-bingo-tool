import { defineRule } from "vite-plus/lint/plugins";

import type { AnyNode } from "#lint/ast.ts";
import { matchDirectory } from "#lint/paths.ts";

interface Options {
  directories?: string[];
}

const isFunction = (node: AnyNode | null | undefined): boolean =>
  node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression";

const isUseCallback = (node: AnyNode | null | undefined): boolean => {
  if (node?.type !== "CallExpression") return false;
  const callee = node.callee as AnyNode & { name?: string; property?: AnyNode & { name?: string } };
  if (callee.type === "Identifier") return callee.name === "useCallback";
  return callee.type === "MemberExpression" && callee.property?.name === "useCallback";
};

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
    const functionNames = new Set<string>();
    const identifierRefs: Array<{ node: AnyNode; name: string }> = [];

    const report = (node: AnyNode) =>
      context.report({
        node: node as never,
        messageId: "outside",
        data: { directories: label },
      });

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
          report(expression);
        } else if (expression.type === "Identifier" && expression.name) {
          identifierRefs.push({ node: expression, name: expression.name });
        }
      },
      "Program:exit"() {
        identifierRefs
          .filter(({ name }) => functionNames.has(name))
          .forEach(({ node }) => report(node));
      },
    };
  },
});
