import type { ErasedPlugin } from "../core/plugin/definePlugin.ts";

export const FALLBACK_LAYOUT_ID = "layout-grid";

export type PluginAvailability = "on" | "off" | "locked" | "blocked";

export type PluginOverrides = Readonly<Record<string, boolean>>;

export const isChosenOn = (plugin: ErasedPlugin, overrides: PluginOverrides): boolean =>
  overrides[plugin.id] ?? plugin.disabledByDefault !== true;

type DeriveInput = {
  readonly plugins: readonly ErasedPlugin[];
  readonly overrides: PluginOverrides;
  readonly layoutTag: number;
};

export const lockedPluginIds = ({
  plugins,
  layoutTag,
}: Pick<DeriveInput, "plugins" | "layoutTag">): ReadonlySet<string> =>
  new Set([
    FALLBACK_LAYOUT_ID,
    ...plugins.filter((p) => p.layout !== undefined && p.tag === layoutTag).map((p) => p.id),
  ]);

const settleRequirements = (
  candidates: readonly ErasedPlugin[],
  locked: ReadonlySet<string>,
): readonly ErasedPlugin[] => {
  const ids = new Set(candidates.map((p) => p.id));
  const kept = candidates.filter(
    (p) => locked.has(p.id) || (p.requires ?? []).every((id) => ids.has(id)),
  );
  return kept.length === candidates.length ? kept : settleRequirements(kept, locked);
};

export const deriveEnabledPlugins = (input: DeriveInput): readonly ErasedPlugin[] => {
  const locked = lockedPluginIds(input);
  return settleRequirements(
    input.plugins.filter((p) => locked.has(p.id) || isChosenOn(p, input.overrides)),
    locked,
  );
};

type AvailabilityFacts = {
  readonly locked: boolean;
  readonly chosenOn: boolean;
  readonly enabled: boolean;
};

const availabilityOf = ({ locked, chosenOn, enabled }: AvailabilityFacts): PluginAvailability => {
  if (locked) return "locked";
  if (!chosenOn) return "off";
  return enabled ? "on" : "blocked";
};

export const pluginAvailabilities = (
  input: DeriveInput,
): ReadonlyMap<string, PluginAvailability> => {
  const locked = lockedPluginIds(input);
  const enabled = new Set(deriveEnabledPlugins(input).map((p) => p.id));
  return new Map(
    input.plugins.map((p) => [
      p.id,
      availabilityOf({
        locked: locked.has(p.id),
        chosenOn: isChosenOn(p, input.overrides),
        enabled: enabled.has(p.id),
      }),
    ]),
  );
};
