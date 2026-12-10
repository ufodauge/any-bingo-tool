import { definePlugin } from "../../core/plugin/definePlugin";
import { CustomPointCounter } from "./CustomPointCounter";
import { customPointsDef } from "./def";

export { pointAt, updatePointAt } from "./points";

export const customPointsPlugin = definePlugin({
  ...customPointsDef,
  panels: {
    // チーム欄の得点。チームの添字をそのまま得点の添字にする (旧 customPoints と同じ)
    TeamColumn: ({ teamIndex }) => (
      <CustomPointCounter teamIndex={teamIndex} plugin={customPointsPlugin} />
    ),
  },
});
