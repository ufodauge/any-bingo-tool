import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { BoardScope, Lifetime, PaletteRemap } from "@any-bingo/contract/state.ts";

export type Sections = Readonly<Record<number, unknown>>;

export type ResetEvent =
  | {
      readonly kind: "reseed";
      readonly scope: BoardScope;
      readonly layoutSeedDependent: boolean;
      readonly keepRoundOnReseed: boolean;
    }
  | { readonly kind: "layout-change" };

const ALL_BOARDS: BoardScope = { kind: "all" };

const resetsOnReseed = (
  lifetime: Lifetime,
  { layoutSeedDependent, keepRoundOnReseed }: Extract<ResetEvent, { kind: "reseed" }>,
): boolean => {
  switch (lifetime) {
    case "round":
      return !keepRoundOnReseed;
    case "tiles":
      return layoutSeedDependent;
    case "lattice":
    case "persistent":
      return false;
  }
};

const shouldReset = (lifetime: Lifetime, event: ResetEvent): boolean => {
  switch (event.kind) {
    case "reseed":
      return resetsOnReseed(lifetime, event);
    case "layout-change":
      return lifetime !== "persistent";
  }
};

const scopeOf = (event: ResetEvent): BoardScope =>
  event.kind === "reseed" ? event.scope : ALL_BOARDS;

type StatefulPlugin = {
  readonly tag: number;
  readonly state: NonNullable<AnyPluginDefinition["state"]>;
};

const statefulPluginsOf = (plugins: readonly AnyPluginDefinition[]): StatefulPlugin[] =>
  plugins.flatMap(({ tag, state }) =>
    tag === undefined || state === undefined ? [] : [{ tag, state }],
  );

export const resetSections = (
  sections: Sections,
  event: ResetEvent,
  plugins: readonly AnyPluginDefinition[],
): Sections => {
  const scope = scopeOf(event);
  const resets = statefulPluginsOf(plugins)
    .filter(({ state }) => shouldReset(state.lifetime, event))
    .map(({ tag, state }) => {
      const current = sections[tag] ?? state.empty();
      return [
        tag,
        state.reset === undefined ? state.empty() : state.reset(current, scope),
      ] as const;
    });
  return { ...sections, ...Object.fromEntries(resets) };
};

export const shiftPaletteNumbersAfterRemoving =
  (removedIndex: number): PaletteRemap =>
  (value) => {
    const removedNumber = removedIndex + 1;
    if (value === removedNumber) return 0;
    return value > removedNumber ? value - 1 : value;
  };

export const remapPaletteSections = (
  sections: Sections,
  remap: PaletteRemap,
  plugins: readonly AnyPluginDefinition[],
): Sections => {
  const remapped = statefulPluginsOf(plugins).flatMap(({ tag, state }) =>
    state.remapPalette === undefined
      ? []
      : [[tag, state.remapPalette(sections[tag] ?? state.empty(), remap)] as const],
  );
  return { ...sections, ...Object.fromEntries(remapped) };
};
