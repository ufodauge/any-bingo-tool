import iconsJson from "../../../../public/icons.json";
import type { IconConfig } from "../icons";
import type { CellSizeMode } from "../schemas";

const iconIds = iconsJson.icons.map((icon) => icon.id);

const base = (id: string): IconConfig => ({
  pathImage: id,
  enabled: true,
  required: false,
  weight: 1,
});

const defaultConfigs: IconConfig[] = iconIds.map(base);

const mixedConfigs: IconConfig[] = iconIds.map((id, i) => ({
  pathImage: id,
  enabled: i % 7 !== 3,
  required: i % 11 === 0,
  weight: [1, 2, 5, 1, 3][i % 5],
}));

export const iconSets = { default: defaultConfigs, mixed: mixedConfigs } as const;

export const SEEDS = [0, 1, 12345, 999999];
export const SIZES = [3, 5, 7, 9];
export const CELL_SIZE_MODES: CellSizeMode[] = ["normal", "random-square", "random"];
export const BOARD_COUNTS = [1, 2];
export const SEED_SCOPES = ["shared", "per-board"] as const;
export const ALLOW_SAME = [false, true];

export type BoardCase = {
  key: string;
  iconSet: keyof typeof iconSets;
  seed: number;
  size: number;
  cellSizeMode: CellSizeMode;
  boardCount: number;
  seedScope: (typeof SEED_SCOPES)[number];
  allowSameElementOccurrence: boolean;
  boardSeeds: number[] | undefined;
};

export const boardCases: BoardCase[] = [];
for (const iconSet of Object.keys(iconSets) as (keyof typeof iconSets)[])
  for (const seed of SEEDS)
    for (const size of SIZES)
      for (const cellSizeMode of CELL_SIZE_MODES)
        for (const boardCount of BOARD_COUNTS)
          for (const seedScope of SEED_SCOPES)
            for (const allowSameElementOccurrence of ALLOW_SAME) {
              const boardSeeds =
                seedScope === "shared"
                  ? undefined
                  : Array.from({ length: boardCount }, (_, i) => seed + i * 7919);
              boardCases.push({
                key: [
                  iconSet,
                  `seed${seed}`,
                  `size${size}`,
                  cellSizeMode,
                  `n${boardCount}`,
                  seedScope,
                  allowSameElementOccurrence ? "same" : "uniq",
                ].join("/"),
                iconSet,
                seed,
                size,
                cellSizeMode,
                boardCount,
                seedScope,
                allowSameElementOccurrence,
                boardSeeds,
              });
            }

export const iconIndex = new Map(iconIds.map((id, i) => [id, i]));

type Cell = {
  pathImage: string;
  rect: { width: number; height: number };
  position: { x: number; y: number };
};

/** @example serializeBoards([[{ pathImage: iconIds[0], rect: { width: 1, height: 2 }, position: { x: 3, y: 4 } }]]) // => ["0,1,2,3,4"] */
export const serializeBoards = (boards: readonly (readonly Cell[])[]): string[] =>
  boards.map((cells) =>
    cells
      .map((c) =>
        [iconIndex.get(c.pathImage), c.rect.width, c.rect.height, c.position.x, c.position.y].join(
          ",",
        ),
      )
      .join(" "),
  );
