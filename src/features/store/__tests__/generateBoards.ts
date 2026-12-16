import type { Placement, Rect } from "@any-bingo/contract/util/geometry.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";

import { drawContents } from "#/core/board/contents.ts";
import { placeRandomRects } from "#/core/util/squarePacking.ts";
import type { IconConfig } from "#/features/store/icons.ts";
import type { CellSizeMode } from "#/features/store/schemas.ts";

type Point = Pick<Placement, "x" | "y">;

export type GeneratedCell = {
  pathImage: string;
  rect: Rect;
  position: Point;
};

export type GenerateBoardsInput = {
  iconConfigs: readonly IconConfig[];
  boardCount: number;
  seed: number;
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
