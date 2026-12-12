import { atom } from "jotai";
import { selectAtom } from "jotai/utils";

import { findLayoutPlugin, resolveLayout } from "#/app/codecRegistry.ts";
import { drawContents } from "#/core/board/contents.ts";
import type { BoardData } from "#/core/board/types.ts";
import { computeLayouts, topologyOf } from "#/core/plugin/layout.ts";
import { allowSameElementOccurrenceAtom } from "#/core/state/coreAtoms.ts";
import { deriveBoardSeeds } from "#/core/state/status.ts";
import { boardCountAtom } from "#/features/store/boardCount.ts";
import { iconConfigsAtom } from "#/features/store/icons.ts";
import { iconResourceItemsAtom } from "#/features/store/iconResource.ts";
import { queryParamsAtom } from "#/features/store/queryParams.ts";
import { boardSeedsAtom, seedNumberAtom } from "#/features/store/seed.ts";

const isSameByJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const layoutDependenciesAtom = selectAtom(
  queryParamsAtom,
  (status) => {
    const { core } = status;
    return {
      layoutTag: core.layoutTag,
      options: resolveLayout(status).options,
      size: core.boardSize,
      boardCount: core.boardCount,
      seed: core.seed,
      boardSeeds: deriveBoardSeeds(core),
    };
  },
  isSameByJson,
);

const boardLayoutsAtom = atom((get) => {
  const { layoutTag, ...input } = get(layoutDependenciesAtom);
  const { layout } = findLayoutPlugin(layoutTag);
  return computeLayouts({ layout: layout!, ...input });
});

const boardTopologiesAtom = atom((get) => get(boardLayoutsAtom).map(topologyOf));

export const boardsAtom = atom((get): BoardData[] => {
  const layouts = get(boardLayoutsAtom);
  const topologies = get(boardTopologiesAtom);
  const icons = drawContents({
    iconConfigs: get(iconConfigsAtom),
    boardCount: get(boardCountAtom),
    seed: get(seedNumberAtom),
    boardSeeds: get(boardSeedsAtom),
    contentSlots: layouts.map((layout) => layout.contentSlots),
    allowSameElementOccurrence: get(allowSameElementOccurrenceAtom),
  });
  const urls = new Map(get(iconResourceItemsAtom).map((item) => [item.id, item.url]));

  return topologies.map((topology, boardIndex) => ({
    topology,
    contents: topology.tiles.map((_, i) => {
      const pathImage = icons[boardIndex]?.[i] ?? "";
      return { pathImage, url: urls.get(pathImage) ?? "" };
    }),
  }));
});
