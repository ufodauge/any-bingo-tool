import { atomWithStorage } from "jotai/utils";

import { createJsonStorage, browserLocalStorage } from "#/core/util/storage.ts";

const isColorIndex = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const colorIndexOf = (json: unknown): number | undefined => (isColorIndex(json) ? json : undefined);

export const fillPaintColorAtom = atomWithStorage<number>(
  "fill:paint-color",
  0,
  createJsonStorage(browserLocalStorage(), colorIndexOf),
  { getOnInit: true },
);
