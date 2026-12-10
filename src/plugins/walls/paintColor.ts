import { atomWithStorage } from "jotai/utils";

export const wallsPaintColorAtom = atomWithStorage<number>("walls:paint-color", 1, undefined, {
  getOnInit: true,
});
