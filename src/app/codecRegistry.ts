import {
  assertBuiltinTags,
  assertUniquePlugins,
  eraseDef,
  type ErasedPlugin,
} from "../core/plugin/definePlugin.ts";
import { createGameStatusCodec } from "../core/state/codec.ts";
import { createDefaultGameStatus, type GameStatus } from "../core/state/status.ts";
import type { Lattice } from "../core/topology/topology.ts";
import { concealDef } from "../plugins/conceal/def.ts";
import { customPointsDef } from "../plugins/custom-points/def.ts";
import { fillDef } from "../plugins/fill/def.ts";
import { layoutGridDef } from "../plugins/layout-grid/def.ts";
import { layoutRandomRectsDef } from "../plugins/layout-random-rects/def.ts";
import { layoutShapeDef } from "../plugins/layout-shape/def.ts";
import { outlineDef } from "../plugins/outline/def.ts";
import { piecesDef } from "../plugins/pieces/def.ts";
import { replaceContentDef } from "../plugins/replace-content/def.ts";
import { scoreDef } from "../plugins/score/def.ts";
import { wallsDef } from "../plugins/walls/def.ts";

export const codecPlugins: readonly ErasedPlugin[] = [
  eraseDef(layoutGridDef),
  eraseDef(layoutRandomRectsDef),
  eraseDef(layoutShapeDef),
  eraseDef(fillDef),
  eraseDef(concealDef),
  eraseDef(scoreDef),
  eraseDef(customPointsDef),
  eraseDef(outlineDef),
  eraseDef(wallsDef),
  eraseDef(piecesDef),
  eraseDef(replaceContentDef),
];

assertUniquePlugins(codecPlugins);
assertBuiltinTags(codecPlugins);

export const layoutPlugins = codecPlugins.filter((p) => p.layout !== undefined);

export const defaultGameStatus: GameStatus = createDefaultGameStatus(layoutGridDef.tag!);

export const gameStatusCodec = createGameStatusCodec(codecPlugins);

export const findLayoutPlugin = (layoutTag: number): ErasedPlugin =>
  layoutPlugins.find((p) => p.tag === layoutTag) ?? eraseDef(layoutGridDef);

export const latticeOf = (status: GameStatus): Lattice => {
  const { layout, options } = resolveLayout(status);
  return layout.lattice({ options, size: status.core.boardSize });
};

export const resolveLayout = (status: GameStatus) => {
  const plugin = findLayoutPlugin(status.core.layoutTag);
  const options = status.sections[plugin.tag!] ?? plugin.state?.empty();
  return { plugin, layout: plugin.layout!, options };
};
