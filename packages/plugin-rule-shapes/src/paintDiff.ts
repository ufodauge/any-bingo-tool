import { paintCommand, type TileColorCommand } from "@any-bingo/contract/ports/tileColor.ts";

type ColorRows = readonly (readonly number[])[];

/**
 * @example paintDiffCommands([[0, 0, 1]], [[2, 0, 0]]) // => [{ kind: "paint", boardIndex: 0, keys: [0], color: 2 }, { kind: "paint", boardIndex: 0, keys: [2], color: 0 }]
 */
export const paintDiffCommands = (before: ColorRows, after: ColorRows): TileColorCommand[] =>
  after.flatMap((colors, boardIndex) => {
    const changed = colors.flatMap((color, key) =>
      color === before[boardIndex]?.[key] ? [] : [{ key, color }],
    );
    return [...Map.groupBy(changed, ({ color }) => color)].map(([color, entries]) =>
      paintCommand(
        boardIndex,
        entries.map(({ key }) => key),
        color,
      ),
    );
  });
