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

// public/icons.json の既定値 (全て候補 ON・必須 OFF・出現率 1)
const defaultConfigs: IconConfig[] = iconIds.map(base);

// 必須・出現率・無効を混ぜたもの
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
  /** seedScope が per-board のときの各ボードのシード (seedAtom の導出と同じ: 2 枚目以降は seed + i) */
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

/** 盤ごとに 1 行。セルは "アイコン番号,幅,高さ,x,y" を空白区切り */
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
