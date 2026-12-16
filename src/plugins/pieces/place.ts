import { PIECE_ICON_MAX } from "@any-bingo/contract/limits.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";

import type { AtomStore, Plugin } from "#/core/plugin/definePlugin.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import type { PieceRows } from "#/plugins/pieces/def.ts";
import { placePiece } from "#/plugins/pieces/rows.ts";
import { pieceColorAtom, pieceIconAtom } from "#/plugins/pieces/selection.ts";

export const placeSelectedPiece = (
  store: AtomStore,
  plugin: Plugin<PieceRows>,
  boardIndex: number,
  key: number,
): void => {
  const { core } = store.get(gameStatusAtom);
  if (boardIndex < 0 || boardIndex >= core.boardCount) return;
  const icon = clamp(Math.trunc(store.get(pieceIconAtom)), { min: 0, max: PIECE_ICON_MAX });
  const color = clamp(Math.trunc(store.get(pieceColorAtom)), { min: 0, max: core.palette.length });
  const rows = store.get(plugin.stateAtom);
  const next = placePiece(rows, boardIndex, { key, icon, color });
  if (next !== rows) store.set(plugin.stateAtom, next);
};
