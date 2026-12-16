// セクション本体 (tag 11): 伏せるボードのビットフラグ (bit 0 = 1 枚目, bit 1 = 2 枚目) の varint
import { uint } from "@any-bingo/contract/codec/codec.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { concealMessages } from "#/messages/plugins/conceal.ts";

const HIDDEN_BITS_MAX = 0b11;

export const concealDef: PluginDef<number> = {
  id: "conceal",
  tag: 11,
  label: concealMessages.label,
  requires: ["fill"],
  state: {
    codec: uint({ max: HIDDEN_BITS_MAX }),
    empty: () => 0,
    scope: "persistent",
  },
};
