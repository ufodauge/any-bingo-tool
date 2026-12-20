import { list, struct, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";
import { MARK_CELLS_MAX, PIECE_ICON_MAX } from "@any-bingo/contract/limits.ts";
import { shuffleArrayWith, type SplitMix64 } from "@any-bingo/contract/util/random.ts";

export const iconCellsCodec = struct({
  icon: uint({ max: PIECE_ICON_MAX }),
  keys: list(uint({ max: MARK_CELLS_MAX - 1 }), { max: MARK_CELLS_MAX }),
});

export type IconCells = Infer<typeof iconCellsCodec>;

export type IconCellsDraw = {
  readonly iconCount: number;
  readonly keys: readonly number[];
  readonly count: number;
  readonly random: SplitMix64;
};

/**
 * @example pickIconCells({ iconCount: 1, keys: [0, 1, 2, 3], count: 4, random }) // => { icon: 0, keys: [0, 1, 2, 3] }
 * @example pickIconCells({ iconCount: 1, keys: [0, 1, 2, 3], count: 2, random })?.keys.length // => 2
 * @example pickIconCells({ iconCount: 0, keys: [0, 1], count: 1, random }) // => undefined
 */
export const pickIconCells = ({
  iconCount,
  keys,
  count,
  random,
}: IconCellsDraw): IconCells | undefined => {
  if (iconCount === 0 || keys.length === 0) return undefined;
  const icon = Math.min(iconCount - 1, random.nextInt(0, iconCount));
  const chosen = count >= keys.length ? keys : shuffleArrayWith(keys, random).slice(0, count);
  return { icon, keys: chosen.toSorted((a, b) => a - b) };
};

/**
 * @example storedCellCountOf(9, 9) // => 81
 * @example storedCellCountOf(4, 9) // => 4
 * @example storedCellCountOf(0, 9) // => 1
 */
export const storedCellCountOf = (count: number, cellCount: number): number =>
  count >= cellCount ? MARK_CELLS_MAX : Math.max(1, Math.trunc(count));

/**
 * @example shownCellCountOf(81, 36) // => 36
 * @example shownCellCountOf(4, 36) // => 4
 */
export const shownCellCountOf = (stored: number, cellCount: number): number =>
  Math.min(stored, cellCount);

export const hasIconCell = ({ keys }: IconCells, key: number): boolean => keys.includes(key);
