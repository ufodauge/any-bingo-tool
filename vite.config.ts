import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  return {
    staged: {
      "*": "vp check --fix",
    },
    fmt: {},
    lint: {
      jsPlugins: [
        { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
        // useEffect の置き場所を制限する自作ルール (lint/)
        "./lint/effects-plugin.ts",
      ],
      rules: {
        "vite-plus/prefer-vite-plus-imports": "error",
        // useEffect は src/core/effects の抽象フックにだけ置く
        "effects/restrict-effect-hooks": ["error", { directories: ["src/core/effects"] }],
        // ref コールバックも useEffect と同じ扱い (useRef のオブジェクト ref は対象外)
        "effects/restrict-ref-callbacks": ["error", { directories: ["src/core/effects"] }],
      },
      options: { typeAware: true, typeCheck: true },
      overrides: [
        {
          // src/core/effects には、useEffect を抽象化したドメイン知識のない汎用フックだけを置く
          files: ["src/core/effects/**"],
          rules: {
            "effects/restrict-effects-directory": ["error", { directories: ["src/core/effects"] }],
          },
        },
        {
          // 依存の向き: core は plugins / app を知らない
          files: ["src/core/**"],
          rules: {
            "no-restricted-imports": [
              "error",
              {
                patterns: [
                  {
                    regex: "(^|/)(plugins|app)(/|$)",
                    message: "core から plugins / app への import は禁止",
                  },
                ],
              },
            ],
          },
        },
      ],
    },
    plugins: lazyPlugins(() => [react({ compiler: true }), tailwindcss()]),
    base: command === "serve" ? "/" : "/any-bingo-tool",
  };
});
