import { defineRule } from "vite-plus/lint/plugins";

import { staticMemberName, type AnyNode } from "#lint/ast.ts";
import { matchDirectory } from "#lint/paths.ts";

const DEFAULT_HOOKS = ["useEffect", "useLayoutEffect", "useInsertionEffect"];
const DEFAULT_SOURCES = ["react"];

interface Options {
  directories?: string[];
  hooks?: string[];
  sources?: string[];
}

const isNonReferencePosition = (id: AnyNode): boolean => {
  const parent = id.parent;
  if (!parent) return true;
  if (parent.type === "ImportSpecifier") return true;
  if (parent.type === "MemberExpression" && parent.property === id && !parent.computed) return true;
  return parent.type === "Property" && parent.key === id && !parent.computed && !parent.shorthand;
};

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
    const options = (context.options[0] ?? {}) as Options;
    const directories = options.directories ?? [];
    if (matchDirectory(context.filename, context.cwd, directories)) return {};

    const hooks = new Set(options.hooks ?? DEFAULT_HOOKS);
    const sources = new Set(options.sources ?? DEFAULT_SOURCES);
    const label = directories.join(", ");
    const hookByLocalName = new Map<string, string>();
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
          if (spec.type !== "ImportSpecifier") {
            namespaceLocals.add(spec.local.name);
            continue;
          }
          const imported = spec.imported?.name ?? spec.imported?.value ?? "";
          if (hooks.has(imported)) {
            hookByLocalName.set(spec.local.name, imported);
            report(spec, imported);
          }
        }
      },
      MemberExpression(node) {
        const member = node as unknown as AnyNode & {
          object: AnyNode & { name?: string };
          property: AnyNode & { name?: string; value?: unknown };
          computed: boolean;
        };
        if (member.object.type !== "Identifier" || !namespaceLocals.has(member.object.name ?? "")) {
          return;
        }
        const name = staticMemberName(member);
        if (name && hooks.has(name)) report(member, name);
      },
      Identifier(node) {
        const id = node as unknown as AnyNode & { name: string };
        const hook = hookByLocalName.get(id.name);
        if (hook && !isNonReferencePosition(id)) report(id, hook);
      },
    };
  },
});
