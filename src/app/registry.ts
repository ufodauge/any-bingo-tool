import {
  assertBuiltinTags,
  assertUniquePlugins,
  erasePlugin,
  type ErasedPlugin,
} from "#/core/plugin/definePlugin.ts";
import { concealPlugin } from "#/plugins/conceal/index.tsx";
import { customPointsPlugin } from "#/plugins/custom-points/index.tsx";
import { fillPlugin } from "#/plugins/fill/index.tsx";
import { fillActionsPlugin } from "#/plugins/fill-actions/index.tsx";
import { layoutGridPlugin } from "#/plugins/layout-grid/index.ts";
import { layoutRandomRectsPlugin } from "#/plugins/layout-random-rects/index.tsx";
import { layoutShapePlugin } from "#/plugins/layout-shape/index.tsx";
import { outlinePlugin } from "#/plugins/outline/index.tsx";
import { piecesPlugin } from "#/plugins/pieces/index.tsx";
import { replaceContentPlugin } from "#/plugins/replace-content/index.tsx";
import { scorePlugin } from "#/plugins/score/index.tsx";
import { wallsPlugin } from "#/plugins/walls/index.tsx";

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
