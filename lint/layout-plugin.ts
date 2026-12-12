import { definePlugin } from "vite-plus/lint/plugins";

import { noLayoutReads } from "#lint/no-layout-reads.ts";
import { noOffsetPositioning } from "#lint/no-offset-positioning.ts";

export default definePlugin({
  meta: { name: "layout" },
  rules: {
    "no-offset-positioning": noOffsetPositioning,
    "no-layout-reads": noLayoutReads,
  },
});
