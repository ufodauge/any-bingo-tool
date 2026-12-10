import { atomWithStorage } from "jotai/utils";

export const outlinePaintColorAtom = atomWithStorage<number>("outline:paint-color", 1, undefined, {
  getOnInit: true,
});
