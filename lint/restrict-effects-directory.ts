import { defineRule } from "vite-plus/lint/plugins";

import type { AnyNode } from "#lint/ast.ts";
import { isAliasedImportInside, isRelativeImportInside, matchDirectory } from "#lint/paths.ts";

interface Options {
  directories?: string[];
  allowedImports?: string[];
  aliases?: Record<string, string>;
}

/**
 * @example "useFoo"
 * @example "use1"
 * @example "use_x"
 */
const HOOK_NAME = /^use[A-Z0-9_]/;

const TYPE_ONLY_DECLARATIONS = new Set([
  "TSTypeAliasDeclaration",
  "TSInterfaceDeclaration",
  "TSDeclareFunction",
]);

interface NamedExport extends AnyNode {
  exportKind?: string;
  declaration: (AnyNode & { id?: { name?: string }; declarations?: AnyNode[] }) | null;
  specifiers: Array<AnyNode & { exportKind?: string; exported: { name?: string; value?: string } }>;
}

const nonHookValueExports = (decl: NamedExport): AnyNode[] => {
  if (decl.exportKind === "type") return [];
  const { declaration } = decl;
  if (!declaration) {
    return decl.specifiers.filter(
      (spec) =>
        spec.exportKind !== "type" &&
        !HOOK_NAME.test(spec.exported.name ?? spec.exported.value ?? ""),
    );
  }
  if (TYPE_ONLY_DECLARATIONS.has(declaration.type)) return [];
  switch (declaration.type) {
    case "FunctionDeclaration":
      return HOOK_NAME.test(declaration.id?.name ?? "") ? [] : [declaration];
    case "VariableDeclaration":
      return (declaration.declarations ?? []).filter((d) => {
        const id = d.id as AnyNode & { name?: string };
        return id.type !== "Identifier" || !HOOK_NAME.test(id.name ?? "");
      });
    default:
      return [declaration];
  }
};

const defaultExportName = (target: AnyNode & { id?: { name?: string }; name?: string }) => {
  switch (target.type) {
    case "FunctionDeclaration":
      return target.id?.name;
    case "Identifier":
      return target.name;
    default:
      return undefined;
  }
};

export const restrictEffectsDirectory = defineRule({
  meta: {
    messages: {
      forbiddenImport:
        "このディレクトリには useEffect を抽象化した汎用フックだけを置く。ドメイン知識を持つフックは呼び出し側に置く ({{source}} の import は不可。許可: {{allowed}} と同ディレクトリ内の import)。",
      forbiddenExport:
        "このディレクトリには useEffect を抽象化した汎用フックだけを置く。ドメイン知識を持つフックは呼び出し側に置く (値の export は use で始まるフックのみ。型は可)。",
    },
    schema: [
      {
        type: "object",
        properties: {
          directories: { type: "array", items: { type: "string" } },
          allowedImports: { type: "array", items: { type: "string" } },
          aliases: { type: "object", additionalProperties: { type: "string" } },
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

    const isAllowedSource = (source: string): boolean =>
      source.startsWith(".")
        ? isRelativeImportInside(source, match.pathInDirectory)
        : isAliasedImportInside(source, options.aliases ?? {}, match.directory) ||
          allowedImports.some((name) => source === name || source.startsWith(`${name}/`));

    const checkSource = (node: unknown, source: string) => {
      if (isAllowedSource(source)) return;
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
        checkSource(node, (node as unknown as { source: { value: string } }).source.value);
      },
      ExportAllDeclaration(node) {
        checkSource(node, (node as unknown as { source: { value: string } }).source.value);
      },
      ExportNamedDeclaration(node) {
        const decl = node as unknown as NamedExport & { source: { value: string } | null };
        if (decl.source) checkSource(node, decl.source.value);
        nonHookValueExports(decl).forEach(reportExport);
      },
      ExportDefaultDeclaration(node) {
        const { declaration } = node as unknown as {
          declaration: AnyNode & { id?: { name?: string }; name?: string };
        };
        if (declaration.type === "TSInterfaceDeclaration") return;
        if (!HOOK_NAME.test(defaultExportName(declaration) ?? "")) reportExport(node);
      },
    };
  },
});
