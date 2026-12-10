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

// 配置に効く入力だけを取り出す。塗りなど他の状態が変わるたびに配置を計算し直さないよう、
// 中身が同じなら前の参照を返す
const layoutInputAtom = selectAtom(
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
  (a, b) => JSON.stringify(a) === JSON.stringify(b),
);

/** ボードごとの配置 (有効なレイアウトプラグインの計算結果) */
export const boardLayoutsAtom = atom((get) => {
  const { layoutTag, ...input } = get(layoutInputAtom);
  const { layout } = findLayoutPlugin(layoutTag);
  return computeLayouts({ layout: layout!, ...input });
});

/** ボードごとの Topology */
export const boardTopologiesAtom = atom((get) => get(boardLayoutsAtom).map(topologyOf));

/**
 * 盤面のパイプライン: レイアウト (①) の配置に、中身の割り当て (②) を重ねる。
 * 中身はレイアウトの contentSlots 個を抽選して先頭から配置数ぶんだけ使う
 * (grid / random 系は size² 個で、乱数の消費順を変えない)
 */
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
