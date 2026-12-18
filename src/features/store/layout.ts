import { topologyOf } from "@any-bingo/contract/ports/board.ts";
import type { Topology } from "@any-bingo/contract/topology/topology.ts";
import { atom } from "jotai";

import { boardLayoutsAtom } from "#/app/scope.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { drawContents } from "#/features/board/contents.ts";
import { iconResourceItemsAtom } from "#/features/store/iconResource.ts";
import { iconConfigsAtom } from "#/features/store/icons.ts";
import {
  allowSameElementOccurrenceAtom,
  boardSeedsAtom,
  seedNumberAtom,
} from "#/features/store/seed.ts";

export type BoardData = {
  readonly topology: Topology;
  readonly contents: readonly (number | undefined)[];
};

export const boardsAtom = atom((get): BoardData[] => {
  const { query, contentSlots } = get(boardLayoutsAtom);
  const isEmpty = query.contents === "empty";
  const drawn = drawContents({
    iconConfigs: get(iconConfigsAtom),
    boardCount: query.boards.length,
    seed: get(seedNumberAtom),
    boardSeeds:
      get(gameStatusAtom).core.seedScope === "per-board" ? get(boardSeedsAtom) : undefined,
    contentSlots,
    allowSameElementOccurrence: get(allowSameElementOccurrenceAtom),
  });
  const indexById = new Map(get(iconResourceItemsAtom).map((item, index) => [item.id, index]));
  return query.boards.map((board, boardIndex) => ({
    topology: topologyOf(board),
    contents: topologyOf(board).tiles.map((_, i) =>
      isEmpty ? undefined : indexById.get(drawn[boardIndex]?.[i] ?? ""),
    ),
  }));
});
