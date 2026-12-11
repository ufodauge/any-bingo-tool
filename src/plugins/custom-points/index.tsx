import { Calculator } from "lucide-react";
import { definePlugin } from "../../core/plugin/definePlugin";
import { CustomPointCounter } from "./CustomPointCounter";
import { customPointsDef } from "./def";

export const customPointsPlugin = definePlugin({
  ...customPointsDef,
  Icon: Calculator,
  panels: {
    TeamColumn: ({ teamIndex }) => (
      <CustomPointCounter teamIndex={teamIndex} plugin={customPointsPlugin} />
    ),
  },
});
