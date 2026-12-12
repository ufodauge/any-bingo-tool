import { definePlugin } from "vite-plus/lint/plugins";

import { noHardcodedText } from "#lint/no-hardcoded-text.ts";

export default definePlugin({
  meta: { name: "text" },
  rules: {
    "no-hardcoded-text": noHardcodedText,
  },
});
