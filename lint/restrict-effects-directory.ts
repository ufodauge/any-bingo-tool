import { defineRule } from "vite-plus/lint/plugins";

import { isRelativeImportInside, matchDirectory } from "./paths.ts";

interface Options {
  directories?: string[];
  allowedImports?: string[];
}

interface AnyNode {
  type: string;
  [key: string]: unknown;
}

// React の慣習に合わせ、use の直後は大文字・数字・_ (`user` のような単語は除く)
const isHookName = (name: string): boolean => /^use[A-Z0-9_]/.test(name);

/**
 * 指定ディレクトリには「useEffect を抽象化した汎用フック」だけを置かせる。
 * ドメイン知識を持つかどうかは機械では判定できないので、依存 (import) と公開物 (export) の形だけを検査する。
 */
export const restrictEffectsDirectory = defineRule({
  meta: {
    messages: {
      forbiddenImport:
        "このディレクトリには useEffect を抽象化した汎用フックだけを置く。ドメイン知識を持つフックは呼び出し側に置く ({{source}} の import は不可。許可: {{allowed}} と同ディレクトリ内の相対 import)。",
      forbiddenExport:
        "このディレクトリには useEffect を抽象化した汎用フックだけを置く。ドメイン知識を持つフックは呼び出し側に置く (値の export は use で始まるフックのみ。型は可)。",
    },
    schema: [
      {
        type: "object",
        properties: {
          directories: { type: "array", items: { type: "string" } },
          allowedImports: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    const match = matchDirectory(context.filename, context.cwd, options.directories ?? []);
    if (!match) return {};

    const allowedImports = options.allowedImports ?? ["react"];
    const allowed = allowedImports.join(", ");

    const checkSource = (node: unknown, source: string) => {
      if (source.startsWith(".")) {
        if (isRelativeImportInside(source, match.pathInDirectory)) return;
      } else if (allowedImports.some((name) => source === name || source.startsWith(`${name}/`))) {
        return;
      }
      context.report({
        node: node as never,
        messageId: "forbiddenImport",
        data: { source, allowed },
      });
    };

    const reportExport = (node: unknown) => {
      context.report({ node: node as never, messageId: "forbiddenExport" });
    };

    return {
      ImportDeclaration(node) {
        const decl = node as unknown as { source: { value: string } };
        checkSource(node, decl.source.value);
      },
      ExportAllDeclaration(node) {
        const decl = node as unknown as { source: { value: string } };
        checkSource(node, decl.source.value);
      },
      ExportNamedDeclaration(node) {
        const decl = node as unknown as AnyNode & {
          exportKind?: string;
          source: { value: string } | null;
          declaration: (AnyNode & { id?: { name?: string }; declarations?: AnyNode[] }) | null;
          specifiers: Array<
            AnyNode & { exportKind?: string; exported: { name?: string; value?: string } }
          >;
        };
        if (decl.source) checkSource(node, decl.source.value);
        if (decl.exportKind === "type") return;

        const declaration = decl.declaration;
        if (declaration) {
          switch (declaration.type) {
            case "TSTypeAliasDeclaration":
            case "TSInterfaceDeclaration":
            case "TSDeclareFunction":
              return;
            case "FunctionDeclaration":
              if (!isHookName(declaration.id?.name ?? "")) reportExport(declaration);
              return;
            case "VariableDeclaration":
              for (const d of declaration.declarations ?? []) {
                const id = d.id as AnyNode & { name?: string };
                if (id.type !== "Identifier" || !isHookName(id.name ?? "")) reportExport(d);
              }
              return;
            default:
              // クラス・enum・namespace など
              reportExport(declaration);
              return;
          }
        }
        for (const spec of decl.specifiers) {
          if (spec.exportKind === "type") continue;
          const name = spec.exported.name ?? spec.exported.value ?? "";
          if (!isHookName(name)) reportExport(spec);
        }
      },
      ExportDefaultDeclaration(node) {
        const decl = node as unknown as {
          declaration: AnyNode & { id?: { name?: string }; name?: string };
        };
        const target = decl.declaration;
        const name =
          target.type === "FunctionDeclaration"
            ? target.id?.name
            : target.type === "Identifier"
              ? target.name
              : undefined;
        if (target.type === "TSInterfaceDeclaration") return;
        if (!isHookName(name ?? "")) reportExport(node);
      },
    };
  },
});
