// セクション本体 (tag 11): 伏せるボードのビットフラグ (bit 0 = 1 枚目, bit 1 = 2 枚目) の varint
import { uint } from "#/core/codec/codec.ts";
import type { PluginDef } from "#/core/plugin/definePlugin.ts";

const HIDDEN_BITS_MAX = 0b11;

export const concealDef: PluginDef<number> = {
  id: "conceal",
  tag: 11,
  label: "盤面を伏せる",
  requires: ["fill"],
  state: {
    codec: uint({ max: HIDDEN_BITS_MAX }),
    empty: () => 0,
    scope: "persistent",
  },
};
