import { erasePlugin, type AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { concealPlugin } from "@any-bingo/plugin-conceal/plugin.ts";
import { customPointsPlugin } from "@any-bingo/plugin-custom-points/plugin.ts";
import { fillActionsPlugin } from "@any-bingo/plugin-fill-actions/plugin.ts";
import { fillPlugin } from "@any-bingo/plugin-fill/plugin.ts";
import { layoutGridPlugin } from "@any-bingo/plugin-layout-grid/plugin.ts";
import { layoutRandomRectsPlugin } from "@any-bingo/plugin-layout-random-rects/plugin.ts";
import { layoutShapePlugin } from "@any-bingo/plugin-layout-shape/plugin.ts";
import { memoPlugin } from "@any-bingo/plugin-memo/plugin.ts";
import { outlinePlugin } from "@any-bingo/plugin-outline/plugin.ts";
import { piecesPlugin } from "@any-bingo/plugin-pieces/plugin.ts";
import { replaceContentPlugin } from "@any-bingo/plugin-replace-content/plugin.ts";
import { bingoPlugin } from "@any-bingo/plugin-rule-bingo/plugin.ts";
import { othelloPlugin } from "@any-bingo/plugin-rule-othello/plugin.ts";
import { shapesPlugin } from "@any-bingo/plugin-rule-shapes/plugin.ts";
import { sameIconPlugin } from "@any-bingo/plugin-same-icon/plugin.ts";
import { scorePlugin } from "@any-bingo/plugin-score/plugin.ts";
import { tileMovePlugin } from "@any-bingo/plugin-tile-move/plugin.ts";
import { wallsPlugin } from "@any-bingo/plugin-walls/plugin.ts";

export const BUILTIN_PLUGINS: readonly AnyPluginDefinition[] = [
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
  erasePlugin(memoPlugin),
  erasePlugin(replaceContentPlugin),
  erasePlugin(sameIconPlugin),
  erasePlugin(tileMovePlugin),
  erasePlugin(bingoPlugin),
  erasePlugin(othelloPlugin),
  erasePlugin(shapesPlugin),
];

export const LAYOUT_NORMAL_ID = layoutGridPlugin.id;
export const LAYOUT_RANDOM_RECTS_ID = layoutRandomRectsPlugin.id;
export const LAYOUT_SHAPE_ID = layoutShapePlugin.id;
