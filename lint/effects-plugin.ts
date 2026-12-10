import { definePlugin } from "vite-plus/lint/plugins";

import { restrictEffectHooks } from "./restrict-effect-hooks.ts";
import { restrictEffectsDirectory } from "./restrict-effects-directory.ts";
import { restrictRefCallbacks } from "./restrict-ref-callbacks.ts";

export default definePlugin({
  meta: { name: "effects" },
  rules: {
    "restrict-effect-hooks": restrictEffectHooks,
    "restrict-effects-directory": restrictEffectsDirectory,
    "restrict-ref-callbacks": restrictRefCallbacks,
  },
});
