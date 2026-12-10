// 盤面を伏せる (hiddenBoardBits)
//
// セクション本体 (tag 11):
//   byte   伏せるボードのビットフラグ (bit 0 = 1 枚目, bit 1 = 2 枚目。0..3)
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import type { StateSpec } from "../../core/state/spec.ts";

export const HIDDEN_BITS_MAX = 0b11;

const state: StateSpec<number> = {
  schema: vb.pipe(vb.number(), vb.safeInteger(), vb.minValue(0), vb.maxValue(HIDDEN_BITS_MAX)),
  empty: () => 0,
  encode: (bits, w) => w.byte(bits & HIDDEN_BITS_MAX),
  decode: (r) => {
    const bits = r.byte("hiddenBoardBits");
    if (bits > HIDDEN_BITS_MAX) {
      throw new Error(`Invalid hiddenBoardBits: ${bits}`);
    }
    return bits;
  },
  // 盤とは独立した設定。リロールしても伏せたままにする
  scope: "persistent",
};

export const concealDef: PluginDef<number> = {
  id: "conceal",
  tag: 11,
  label: "盤面を伏せる",
  state,
};
