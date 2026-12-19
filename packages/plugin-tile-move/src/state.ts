import { list, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";
import { PLUGIN_TAG_MAX } from "@any-bingo/contract/limits.ts";
import type { SharedStateDecl } from "@any-bingo/contract/state.ts";

const keptTagsCodec = list(uint({ max: PLUGIN_TAG_MAX }), { max: PLUGIN_TAG_MAX });

export type KeptTags = Infer<typeof keptTagsCodec>;

export const tileMoveState: SharedStateDecl<KeptTags> = {
  codec: keptTagsCodec,
  lifetime: "persistent",
  empty: () => [],
};
