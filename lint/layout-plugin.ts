import { definePlugin } from "vite-plus/lint/plugins";

import { noLayoutReads } from "./no-layout-reads.ts";
import { noOffsetPositioning } from "./no-offset-positioning.ts";

export default definePlugin({
  meta: { name: "layout" },
  rules: {
    "no-offset-positioning": noOffsetPositioning,
    "no-layout-reads": noLayoutReads,
  },
});
