import { atom } from "jotai";
import { selectAtom } from "jotai/utils";

import { findLayoutPlugin, resolveLayout } from "../../app/codecRegistry";
import { drawContents } from "../../core/board/contents";
import type { BoardData } from "../../core/board/types";
import { computeLayouts, topologyOf } from "../../core/plugin/layout";
import { allowSameElementOccurrenceAtom } from "../../core/state/coreAtoms";
import { deriveBoardSeeds } from "../../core/state/status";
import { boardCountAtom } from "./boardCount";
import { iconConfigsAtom } from "./icons";
import { iconResourceItemsAtom } from "./iconResource";
import { queryParamsAtom } from "./queryParams";
import { boardSeedsAtom, seedNumberAtom } from "./seed";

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

export const boardLayoutsAtom = atom((get) => {
  const { layoutTag, ...input } = get(layoutDependenciesAtom);
  const { layout } = findLayoutPlugin(layoutTag);
  return computeLayouts({ layout: layout!, ...input });
});

export const boardTopologiesAtom = atom((get) => get(boardLayoutsAtom).map(topologyOf));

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
