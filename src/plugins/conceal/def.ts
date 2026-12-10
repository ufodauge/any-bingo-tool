// セクション本体 (tag 11):
//   byte   伏せるボードのビットフラグ (bit 0 = 1 枚目, bit 1 = 2 枚目。0..3)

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
  scope: "persistent",
};

export const concealDef: PluginDef<number> = {
  id: "conceal",
  tag: 11,
  label: "盤面を伏せる",
  requires: ["fill"],
  state,
};
