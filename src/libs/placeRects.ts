import type { Placement } from "./forms.ts";
import type { SplitMix64 } from "./random.ts";
import { generateRandomRects } from "./squarePacking.ts";

const SQUARE_ONLY_TILE_SIDE_LIMIT = 3;

export const placeRandomRects = (size: number, squareOnly: boolean, rng: SplitMix64): Placement[] =>
  generateRandomRects(
    size,
    squareOnly ? Math.min(Math.floor(size / 2), SQUARE_ONLY_TILE_SIDE_LIMIT) : size,
    () => rng.nextInt(0, 100000) / 100000,
    { generateRect: !squareOnly },
  );
