import { Trophy } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { scoreDef } from "#/plugins/score/def.ts";
import { ScoreHeader } from "#/plugins/score/ScoreHeader.tsx";

export const scorePlugin = definePlugin({
  ...scoreDef,
  Icon: Trophy,
  panels: {
    BoardHeader: (props) => <ScoreHeader {...props} plugin={scorePlugin} />,
  },
});
