// 置くキャラの選択 (アイコンの番号と色)。ブラウザごとの設定で、URL には載せない
import { atomWithStorage } from "jotai/utils";

const options = { getOnInit: true } as const;

/** アイコンリソースの何番目か */
export const pieceIconAtom = atomWithStorage<number>("pieces:icon", 0, undefined, options);

/** 0 = 色なし、1.. = パレット番号 */
export const pieceColorAtom = atomWithStorage<number>("pieces:color", 0, undefined, options);
