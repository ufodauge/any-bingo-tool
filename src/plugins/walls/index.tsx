import { definePlugin } from "../../core/plugin/definePlugin";
import { setKeyedValues } from "../../core/state/keyedWrite";
import { BrickWall } from "lucide-react";
import { wallsDef } from "./def";
import { wallsPaintColorAtom } from "./paintColor";
import { WallsPaintOptions } from "./PaintOptions";
import { WallsMenuSection } from "./WallsMenuSection";
import { WallsOverlay } from "./WallsOverlay";

// ドラッグで塗る値。押した辺をトグルした結果 (同じ色なら 0 = 消す) に合わせて、なぞった辺を同じ値にする。
// 消す辺から始めたドラッグで他の辺が塗られてしまうのを避けるため。ドラッグは 1 つずつなのでモジュールで持つ
let dragValue = 0;

export const wallsPlugin = definePlugin({
  ...wallsDef,
  BoardOverlay: (props) => <WallsOverlay plugin={wallsPlugin} {...props} />,
  tools: [
    {
      id: "walls.draw",
      label: "壁",
      Icon: BrickWall,
      Options: WallsPaintOptions,
      // 辺の当たり判定は core が重ねる。このツールの間、タイルのクリックは何もしない (onTile を持たない)
      edgeTargets: true,
      onEdge: ({ kind, store, boardIndex, edge }) => {
        if (kind === "down") {
          const color = store.get(wallsPaintColorAtom);
          const current = store.get(wallsPlugin.stateAtom)[boardIndex]?.[edge] ?? 0;
          dragValue = current === color ? 0 : color;
        }
        setKeyedValues(store, wallsPlugin, boardIndex, [edge], dragValue);
      },
    },
  ],
  CellMenuSection: (props) => <WallsMenuSection plugin={wallsPlugin} {...props} />,
});
