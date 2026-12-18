import { readFile } from "node:fs/promises";

import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins, type Plugin } from "vite-plus";

/**
 * @example "src/handout.md"
 * @example "packages/rule-bingo/src/handout.md?import"
 * @example "C:/work/rules.md?v=1"
 */
const TEXT_MODULE_ID = /\.md(?:\?.*)?$/;

/**
 * @example "?import"
 * @example "?v=1"
 * @example "?raw&import"
 */
const MODULE_ID_QUERY = /\?.*$/;

const textModules = (): Plugin => ({
  name: "text-modules",
  load: {
    filter: { id: TEXT_MODULE_ID },
    handler: async (id) => {
      const text = await readFile(id.replace(MODULE_ID_QUERY, ""), "utf8");
      return `export default ${JSON.stringify(text)};`;
    },
  },
});

const EFFECT_DIRECTORIES = { directories: ["src/core/effects"] };

const IMPORT_ALIASES = { "#/": "src/" };

const RELATIVE_IMPORT = {
  regex: "^\\.{1,2}/",
  message: "package.json の imports で定義した絶対パス (#/ など) で import する",
};

const REACT_COMPILER_RULES = [
  "static-components",
  "use-memo",
  "void-use-memo",
  "preserve-manual-memoization",
  "incompatible-library",
  "immutability",
  "globals",
  "refs",
  "set-state-in-effect",
  "error-boundaries",
  "purity",
  "set-state-in-render",
  "unsupported-syntax",
  "config",
  "gating",
];

const CORE_MUST_NOT_IMPORT_PLUGINS_OR_APP = {
  regex: "(^|/)(plugins|app)(/|$)",
  message: "core から plugins / app への import は禁止",
};

export default defineConfig(({ command }) => {
  return {
    staged: {
      "*": "vp check --fix",
    },
    fmt: {
      ignorePatterns: [".claude/**"],
      sortImports: true,
      sortPackageJson: true,
    },
    lint: {
      ignorePatterns: [".claude/**", "dist"],
      plugins: ["eslint", "typescript", "react"],
      categories: { correctness: "error" },
      env: { browser: true, es2020: true },
      jsPlugins: [
        { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
        { name: "react-hooks-js", specifier: "eslint-plugin-react-hooks" },
        "./lint/effects-plugin.ts",
        "./lint/layout-plugin.ts",
        "./lint/text-plugin.ts",
      ],
      rules: {
        "typescript/no-explicit-any": "error",
        "typescript/ban-ts-comment": "error",
        "react/rules-of-hooks": "error",
        "react/exhaustive-deps": "error",
        "react/only-export-components": ["error", { allowConstantExport: true }],
        ...Object.fromEntries(
          REACT_COMPILER_RULES.map((rule) => [`react-hooks-js/${rule}`, "error"]),
        ),
        "vite-plus/prefer-vite-plus-imports": "error",
        "effects/restrict-effect-hooks": ["error", EFFECT_DIRECTORIES],
        "effects/restrict-ref-callbacks": ["error", EFFECT_DIRECTORIES],
        "layout/no-offset-positioning": "error",
        "layout/no-layout-reads": "error",
        "no-restricted-imports": ["error", { patterns: [RELATIVE_IMPORT] }],
      },
      options: { typeAware: true, typeCheck: true },
      overrides: [
        {
          files: ["src/**", "packages/*/src/**"],
          rules: { "text/no-hardcoded-text": "error" },
        },
        {
          files: [
            "src/messages/**",
            "src/**/*.test.ts",
            "src/**/*.test.tsx",
            "src/**/__tests__/**",
            "packages/*/src/messages.ts",
            "packages/*/src/**/__tests__/**",
          ],
          rules: { "text/no-hardcoded-text": "off" },
        },
        {
          files: ["src/core/effects/**"],
          rules: {
            "effects/restrict-effects-directory": [
              "error",
              { ...EFFECT_DIRECTORIES, aliases: IMPORT_ALIASES },
            ],
          },
        },
        {
          files: ["src/core/**"],
          rules: {
            "no-restricted-imports": [
              "error",
              { patterns: [RELATIVE_IMPORT, CORE_MUST_NOT_IMPORT_PLUGINS_OR_APP] },
            ],
          },
        },
      ],
    },
    css: { modules: { localsConvention: "camelCaseOnly" } },
    plugins: [textModules(), lazyPlugins(() => [react({ compiler: true })])],
    base: command === "serve" ? "/" : "/any-bingo-tool",
  };
});
