// 壁ツールで引く色 (パレット番号 + 1、0 = 消しゴム)。ブラウザごとの設定で、URL には載せない
import { atomWithStorage } from "jotai/utils";

export const wallsPaintColorAtom = atomWithStorage<number>("walls:paint-color", 1, undefined, {
  getOnInit: true,
});
