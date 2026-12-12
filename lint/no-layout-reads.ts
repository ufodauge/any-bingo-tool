import { defineRule } from "vite-plus/lint/plugins";

import { staticMemberName } from "#lint/ast.ts";

const LAYOUT_PROPERTIES = new Set([
  "getBoundingClientRect",
  "getClientRects",
  "offsetWidth",
  "offsetHeight",
  "offsetTop",
  "offsetLeft",
  "offsetParent",
  "clientWidth",
  "clientHeight",
  "clientTop",
  "clientLeft",
  "scrollWidth",
  "scrollHeight",
]);

const LAYOUT_FUNCTION = "getComputedStyle";

export const noLayoutReads = defineRule({
  meta: {
    messages: {
      read: "`{{name}}` でレイアウトを読むのは禁止。寸法の関係は CSS (grid / cqw / anchor positioning) で表す。",
    },
    schema: [],
  },
  create(context) {
    const report = (node: unknown, name: string) =>
      context.report({ node: node as never, messageId: "read", data: { name } });

    return {
      MemberExpression(node) {
        const name = staticMemberName(node as never);
        if (name !== undefined && LAYOUT_PROPERTIES.has(name)) report(node, name);
      },
      CallExpression(node) {
        const { callee } = node as unknown as { callee: { type: string; name?: string } };
        if (callee.type === "Identifier" && callee.name === LAYOUT_FUNCTION) {
          report(node, LAYOUT_FUNCTION);
        }
      },
    };
  },
});
