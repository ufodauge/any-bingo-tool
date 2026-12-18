import { list, uint } from "@any-bingo/contract/codec/codec.ts";
import { PLUGIN_TAG_MAX } from "@any-bingo/contract/limits.ts";
import type { FeatureTag } from "@any-bingo/contract/ports/occupancy.ts";
import type { SharedStateDecl } from "@any-bingo/contract/state.ts";

export type KeptFeatures = readonly FeatureTag[];

export const keptFeaturesState: SharedStateDecl<KeptFeatures> = {
  codec: list(uint({ max: PLUGIN_TAG_MAX }), { max: PLUGIN_TAG_MAX }),
  lifetime: "persistent",
  empty: () => [],
};

export const withCarried = (
  kept: KeptFeatures,
  tag: FeatureTag,
  carried: boolean,
): KeptFeatures => {
  const others = kept.filter((keptTag) => keptTag !== tag);
  return carried ? others : [...others, tag].toSorted((a, b) => a - b);
};
