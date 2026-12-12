import { Calculator } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { CustomPointCounter } from "#/plugins/custom-points/CustomPointCounter.tsx";
import { customPointsDef } from "#/plugins/custom-points/def.ts";

export const customPointsPlugin = definePlugin({
  ...customPointsDef,
  Icon: Calculator,
  panels: {
    TeamColumn: ({ teamIndex }) => (
      <CustomPointCounter teamIndex={teamIndex} plugin={customPointsPlugin} />
    ),
  },
});
