import { definePlugin } from "vite-plus/lint/plugins";

import { restrictEffectHooks } from "#lint/restrict-effect-hooks.ts";
import { restrictEffectsDirectory } from "#lint/restrict-effects-directory.ts";
import { restrictRefCallbacks } from "#lint/restrict-ref-callbacks.ts";

export default definePlugin({
  meta: { name: "effects" },
  rules: {
    "restrict-effect-hooks": restrictEffectHooks,
    "restrict-effects-directory": restrictEffectsDirectory,
    "restrict-ref-callbacks": restrictRefCallbacks,
  },
});
