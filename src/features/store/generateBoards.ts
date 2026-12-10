import type { Point, Rect } from "../../libs/forms";
import { drawContents } from "../../core/board/contents";
import { SplitMix64 } from "../../libs/random";
import { placeRandomRects } from "../../libs/placeRects";
import type { IconConfig } from "./icons";
import type { CellSizeMode } from "./schemas";

export type GeneratedCell = {
  pathImage: string;
  rect: Rect;
  /** 盤面左上を原点とする格子座標 (セルが占有する領域の左上) */
  position: Point;
};

export type GenerateBoardsInput = {
  iconConfigs: readonly IconConfig[];
  boardCount: number;
  seed: number;
  /** 共通シードのときは undefined。1 本の乱数列を全ボードで順に使う (既存の盤面を変えないため) */
  boardSeeds: readonly number[] | undefined;
  size: number;
  cellSizeMode: CellSizeMode;
  allowSameElementOccurrence: boolean;
};

const RECT_MIN_SIZE = {
  width: 1,
  height: 1,
} as const;

const placeAllBoards = ({
  boardCount,
  seed,
  boardSeeds,
  size,
  cellSizeMode,
}: GenerateBoardsInput) => {
  const sharedRng = new SplitMix64(seed);

  return Array.from({ length: boardCount }, (_, boardIndex) => {
    const rng = boardSeeds === undefined ? sharedRng : new SplitMix64(boardSeeds[boardIndex]);
    return placeRandomRects(size, cellSizeMode === "random-square", rng);
  });
};

/**
 * 旧実装の盤面生成 (cellSizeMode で配置を分岐する)。いまの画面は core のパイプライン
 * (レイアウトプラグイン + drawContents) で組んでいて、これはゴールデンテストと
 * layoutParity.test.ts が「旧実装と同じ盤面か」を確かめる基準としてだけ残している
 */
export const generateBoards = (input: GenerateBoardsInput): GeneratedCell[][] => {
  const icons = drawContents({
    ...input,
    contentSlots: Array.from({ length: input.boardCount }, () => input.size * input.size),
  });

  if (input.cellSizeMode === "normal") {
    const cellsCount = input.size * input.size;
    return icons.map((boardIcons) =>
      boardIcons.slice(0, cellsCount).map((path, i) => ({
        pathImage: path,
        rect: RECT_MIN_SIZE,
        position: { x: i % input.size, y: Math.floor(i / input.size) },
      })),
    );
  }

  return placeAllBoards(input).map((placements, boardIndex) =>
    placements.map(({ x, y, width, height }, i) => ({
      pathImage: icons[boardIndex][i],
      rect: { width, height },
      position: { x, y },
    })),
  );
};
