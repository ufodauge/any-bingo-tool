import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { TileBoundFeature, TileBoundQuery } from "@any-bingo/contract/ports/tileBound.ts";
import type { TileBoundDecl } from "@any-bingo/contract/state.ts";

export type FeatureTag = number;

export type TileBoundPlugin = {
  readonly plugin: AnyPluginDefinition;
  readonly tag: FeatureTag;
  readonly tileBound: TileBoundDecl<unknown>;
};

export const tileBoundPluginsOf = (
  plugins: readonly AnyPluginDefinition[],
): readonly TileBoundPlugin[] =>
  plugins.flatMap((plugin) =>
    plugin.state?.tileBound === undefined || plugin.tag === undefined
      ? []
      : [{ plugin, tag: plugin.tag, tileBound: plugin.state.tileBound }],
  );

export const tileBoundFeaturesOf = (plugins: readonly AnyPluginDefinition[]): TileBoundFeature[] =>
  tileBoundPluginsOf(plugins).map(({ plugin, tag }) => ({
    tag,
    icon: plugin.icon,
    label: plugin.label,
  }));

export const tileBoundQueryOf = (plugins: readonly AnyPluginDefinition[]): TileBoundQuery => ({
  features: tileBoundFeaturesOf(plugins),
});
