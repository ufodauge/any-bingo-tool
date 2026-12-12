import type { AtomStore, Plugin } from "#/core/plugin/definePlugin.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { PIECE_ICON_MAX } from "#/core/state/limits.ts";
import { clampValue } from "#/core/state/keyedWrite.ts";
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
  const icon = clampValue(Math.trunc(store.get(pieceIconAtom)), PIECE_ICON_MAX);
  const color = clampValue(Math.trunc(store.get(pieceColorAtom)), core.palette.length);
  const rows = store.get(plugin.stateAtom);
  const next = placePiece(rows, boardIndex, { key, icon, color });
  if (next !== rows) store.set(plugin.stateAtom, next);
};
