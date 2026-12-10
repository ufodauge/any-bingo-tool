import { Trophy } from "lucide-react";
import { definePlugin } from "../../core/plugin/definePlugin";
import { scoreDef } from "./def";
import { ScoreHeader } from "./ScoreHeader";

export { countColors } from "./countColors";

export const scorePlugin = definePlugin({
  ...scoreDef,
  Icon: Trophy,
  panels: {
    BoardHeader: (props) => <ScoreHeader {...props} plugin={scorePlugin} />,
  },
});
