import {
  assertBuiltinTags,
  assertUniquePlugins,
  erasePlugin,
  type ErasedPlugin,
} from "../core/plugin/definePlugin";
import { concealPlugin } from "../plugins/conceal";
import { customPointsPlugin } from "../plugins/custom-points";
import { fillPlugin } from "../plugins/fill";
import { fillActionsPlugin } from "../plugins/fill-actions";
import { layoutGridPlugin } from "../plugins/layout-grid";
import { layoutRandomRectsPlugin } from "../plugins/layout-random-rects";
import { layoutShapePlugin } from "../plugins/layout-shape";
import { outlinePlugin } from "../plugins/outline";
import { piecesPlugin } from "../plugins/pieces";
import { replaceContentPlugin } from "../plugins/replace-content";
import { scorePlugin } from "../plugins/score";
import { wallsPlugin } from "../plugins/walls";

export {
  defaultGameStatus,
  findLayoutPlugin,
  gameStatusCodec,
  layoutPlugins,
  resolveLayout,
} from "./codecRegistry";
export {
  concealPlugin,
  customPointsPlugin,
  fillActionsPlugin,
  fillPlugin,
  layoutGridPlugin,
  layoutRandomRectsPlugin,
  layoutShapePlugin,
  outlinePlugin,
  piecesPlugin,
  replaceContentPlugin,
  scorePlugin,
  wallsPlugin,
};

export const plugins: readonly ErasedPlugin[] = [
  erasePlugin(layoutGridPlugin),
  erasePlugin(layoutRandomRectsPlugin),
  erasePlugin(layoutShapePlugin),
  erasePlugin(fillPlugin),
  erasePlugin(fillActionsPlugin),
  erasePlugin(concealPlugin),
  erasePlugin(scorePlugin),
  erasePlugin(customPointsPlugin),
  erasePlugin(outlinePlugin),
  erasePlugin(wallsPlugin),
  erasePlugin(piecesPlugin),
  erasePlugin(replaceContentPlugin),
];

assertUniquePlugins(plugins);
assertBuiltinTags(plugins);
