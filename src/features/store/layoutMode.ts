// 設定画面の「マスの配置」の選択 (通常 / 大きさがランダム〔正方形のみ〕 / 大きさがランダム / 自由な形)。
// 最初の 3 つは従来の「マスの大きさ」の 3 択 (cellSizeMode) と同じで、URL 上の表現 (layoutTag + squareOnly) も変えない。
// 自由な形は layoutTag = layout-shape の tag で、状態 (幅・高さ・有効なマス) は layout-shape のセクションに持つ
import { atom } from "jotai";

import { codecPlugins, latticeOf } from "../../app/codecRegistry";
import { gameStatusAtom } from "../../core/state/gameStatus";
import { runInTransaction } from "../../core/state/queryParams";
import { resetSections } from "../../core/state/transitions";
import type { GameStatus } from "../../core/state/status";
import { layoutShapeDef } from "../../plugins/layout-shape/def";
import { cellSizeModeOf, withCellSizeMode } from "../../plugins/layout-random-rects/cellSizeMode";
import type { CellSizeMode } from "./schemas";
import { fullShape, type ShapeState } from "../../plugins/layout-shape/shape";

export type LayoutMode = CellSizeMode | "shape";

const SHAPE_TAG = layoutShapeDef.tag!;

export const layoutModeOf = (status: GameStatus): LayoutMode =>
  status.core.layoutTag === SHAPE_TAG ? "shape" : cellSizeModeOf(status);

/** 格子の大きさが変わると anchor・辺 id の意味が変わるので、lattice / tiles / round の状態を消す */
const resetIfLatticeChanged = (prev: GameStatus, next: GameStatus): GameStatus => {
  const a = latticeOf(prev);
  const b = latticeOf(next);
  return a.width === b.width && a.height === b.height
    ? next
    : resetSections(next, { kind: "layout" }, codecPlugins);
};

/**
 * status を書き換えずに、配置を変えた状態を返す。
 * 自由な形を選んだ直後は、いまの boardSize の全マスが有効な状態にする (盤の見た目が変わらない)
 */
export const withLayoutMode = (status: GameStatus, mode: LayoutMode): GameStatus => {
  const next: GameStatus =
    mode === "shape"
      ? {
          core: { ...status.core, layoutTag: SHAPE_TAG },
          sections: {
            ...status.sections,
            [SHAPE_TAG]: fullShape(status.core.boardSize, status.core.boardSize),
          },
        }
      : withCellSizeMode(status, mode);
  return resetIfLatticeChanged(status, next);
};

export const layoutModeAtom = atom(
  (get) => layoutModeOf(get(gameStatusAtom)),
  (get, set, mode: LayoutMode) => {
    set(gameStatusAtom, withLayoutMode(get(gameStatusAtom), mode));
  },
);

/** 外形を丸ごと差し替える。幅・高さが変わるときだけ lattice / tiles / round をリセットする (外形の編集 = present だけの変更では残す) */
export const withShape = (status: GameStatus, shape: ShapeState): GameStatus =>
  resetIfLatticeChanged(status, {
    ...status,
    sections: { ...status.sections, [SHAPE_TAG]: shape },
  });

export const setShapeAtom = atom(null, (get, set, shape: ShapeState) => {
  runInTransaction(() => set(gameStatusAtom, withShape(get(gameStatusAtom), shape)));
});
