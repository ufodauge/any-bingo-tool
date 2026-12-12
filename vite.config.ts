import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

const EFFECT_DIRECTORIES = { directories: ["src/core/effects"] };

const IMPORT_ALIASES = { "#/": "src/" };

const RELATIVE_IMPORT = {
  regex: "^\\.{1,2}/",
  message: "package.json の imports で定義した絶対パス (#/ など) で import する",
};

const CORE_MUST_NOT_IMPORT_PLUGINS_OR_APP = {
  regex: "(^|/)(plugins|app)(/|$)",
  message: "core から plugins / app への import は禁止",
};

export default defineConfig(({ command }) => {
  return {
    staged: {
      "*": "vp check --fix",
    },
    fmt: { ignorePatterns: [".claude/**"] },
    lint: {
      ignorePatterns: [".claude/**"],
      jsPlugins: [
        { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
        "./lint/effects-plugin.ts",
        "./lint/layout-plugin.ts",
      ],
      rules: {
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
    plugins: lazyPlugins(() => [react({ compiler: true }), tailwindcss()]),
    base: command === "serve" ? "/" : "/any-bingo-tool",
  };
});
