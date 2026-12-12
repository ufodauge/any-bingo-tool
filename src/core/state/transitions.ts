import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";
import type { StateSpec, Scope } from "#/core/state/spec.ts";
import type { GameStatus } from "#/core/state/status.ts";

export type ResetEvent =
  | {
      kind: "reseed";
      boardIndex?: number;
      layoutSeedDependent: boolean;
    }
  | {
      kind: "layout";
    };

const shouldResetOnReseed = (
  scope: Scope,
  layoutSeedDependent: boolean,
  keepRoundOnReseed: boolean,
): boolean => {
  switch (scope) {
    case "round":
      return !keepRoundOnReseed;
    case "tiles":
      return layoutSeedDependent;
    case "lattice":
    case "persistent":
      return false;
  }
};

const shouldReset = (scope: Scope, event: ResetEvent, keepRoundOnReseed: boolean): boolean => {
  switch (event.kind) {
    case "reseed":
      return shouldResetOnReseed(scope, event.layoutSeedDependent, keepRoundOnReseed);
    case "layout":
      return scope !== "persistent";
  }
};

type StatefulPlugin = { tag: number; state: StateSpec<unknown> };

const statefulPluginsOf = (plugins: readonly ErasedPlugin[]): StatefulPlugin[] =>
  plugins.flatMap(({ tag, state }) =>
    tag === undefined || state === undefined ? [] : [{ tag, state }],
  );

export const resetSections = (
  status: GameStatus,
  event: ResetEvent,
  plugins: readonly ErasedPlugin[],
): GameStatus => {
  const boardIndex = event.kind === "reseed" ? event.boardIndex : undefined;
  const resetEntries = statefulPluginsOf(plugins)
    .filter(({ state }) => shouldReset(state.scope, event, status.core.keepRoundOnReseed))
    .map(({ tag, state }) => {
      const current = status.sections[tag] ?? state.empty();
      return [tag, state.reset ? state.reset(current, boardIndex) : state.empty()] as const;
    });
  return { ...status, sections: { ...status.sections, ...Object.fromEntries(resetEntries) } };
};

const shiftPaletteIndexAfterRemoving =
  (removedIndex: number) =>
  (value: number): number => {
    const removedValue = removedIndex + 1;
    if (value === removedValue) return 0;
    return value > removedValue ? value - 1 : value;
  };

export const removePaletteColor = (
  status: GameStatus,
  index: number,
  plugins: readonly ErasedPlugin[],
): GameStatus => {
  const remap = shiftPaletteIndexAfterRemoving(index);
  const remappedSections = statefulPluginsOf(plugins).flatMap(({ tag, state }) =>
    state.remapPalette === undefined
      ? []
      : [[tag, state.remapPalette(status.sections[tag] ?? state.empty(), remap)] as const],
  );
  return {
    core: { ...status.core, palette: status.core.palette.toSpliced(index, 1) },
    sections: { ...status.sections, ...Object.fromEntries(remappedSections) },
  };
};
