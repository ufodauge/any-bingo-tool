// 縁どりツールで付ける色 (パレット番号 + 1、0 = なしに戻す)。ブラウザごとの設定で、URL には載せない
import { atomWithStorage } from "jotai/utils";

export const outlinePaintColorAtom = atomWithStorage<number>("outline:paint-color", 1, undefined, {
  getOnInit: true,
});
