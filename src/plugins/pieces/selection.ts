import { atomWithStorage } from "jotai/utils";

const options = { getOnInit: true } as const;

export const pieceIconAtom = atomWithStorage<number>("pieces:icon", 0, undefined, options);

export const pieceColorAtom = atomWithStorage<number>("pieces:color", 0, undefined, options);
