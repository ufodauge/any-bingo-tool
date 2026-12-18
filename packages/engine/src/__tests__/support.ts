import { uint, union } from "@any-bingo/contract/codec/codec.ts";
import type { LayoutDecl } from "@any-bingo/contract/layout.ts";
import {
  definePlugin,
  erasePlugin,
  provide,
  type AnyPluginDefinition,
  type PluginDefinition,
  type PluginShape,
} from "@any-bingo/contract/plugin.ts";
import { definePort } from "@any-bingo/contract/port.ts";
import type { TileContents } from "@any-bingo/contract/ports/board.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";

import { unwrapOk } from "#/__tests__/unwrap.ts";
import { computeBoardsQuery } from "#/boards.ts";
import { resolveEnabled, type Selection } from "#/enabling.ts";
import { createRegistry } from "#/registry.ts";
import type { EngineScope } from "#/scope.ts";
import type { EngineSnapshot } from "#/snapshot.ts";
import { TWO_TEAMS_WITH_SPARE_COLOR, iconsNamed } from "#/testing/harness.ts";

export const GRID_LAYOUT_TAG = 1;
export const GRID_LAYOUT_ID = "layout-grid";

export const gridLayoutDecl = (seedDependent: boolean): LayoutDecl<undefined> => ({
  seedDependent,
  lattice: ({ size }) => ({ width: size, height: size }),
  compute: ({ size }) => ({
    lattice: { width: size, height: size },
    present: new Uint8Array(size * size).fill(1),
    rects: Array.from({ length: size * size }, (_, i) => ({
      x: i % size,
      y: Math.floor(i / size),
      width: 1,
      height: 1,
    })),
    contentSlots: size * size,
  }),
});

export const layoutPlugin = (id: string, tag: number, seedDependent = false) =>
  erasePlugin(
    definePlugin({
      id,
      tag,
      label: id,
      icon: "grid-3x3",
      slot: "layout",
      layout: gridLayoutDecl(seedDependent),
    }),
  );

export const counterPort = definePort({
  id: "counter",
  query: uint({ max: 999 }),
  command: union({ add: { amount: uint({ max: 99 }) } }),
});

export const addCommand = (amount: number) => ({ kind: "add" as const, amount });

export const COUNTER_TAG = 20;

export const counterProvider = definePlugin<{
  readonly state: number;
  readonly ports: readonly [typeof counterPort];
}>({
  id: "counter",
  tag: COUNTER_TAG,
  label: "counter",
  icon: "hash",
  enabledByDefault: true,
  state: { codec: uint({ max: 999 }), lifetime: "round", empty: () => 0 },
  consumes: [counterPort],
  provides: [
    provide({
      port: counterPort,
      query: (state) => state,
      apply: (state, command) => state + command.amount,
    }),
  ],
});

export const plainPlugin = <X extends PluginShape>(
  definition: PluginDefinition<X>,
): AnyPluginDefinition => erasePlugin(definition);

export type ScopeInput = {
  readonly plugins: readonly AnyPluginDefinition[];
  readonly layouts?: readonly AnyPluginDefinition[];
  readonly selection?: Partial<Selection>;
  readonly sections?: Readonly<Record<number, unknown>>;
  readonly keptTags?: readonly number[];
  readonly locals?: Readonly<Record<string, unknown>>;
  readonly size?: number;
  readonly boardCount?: number;
  readonly perBoardSeed?: boolean;
  readonly contents?: TileContents;
  readonly seeds?: readonly number[];
  readonly teams?: TeamsQuery;
};

export const scopeOf = (input: ScopeInput): EngineScope => {
  const layouts = input.layouts ?? [layoutPlugin(GRID_LAYOUT_ID, GRID_LAYOUT_TAG)];
  const registry = unwrapOk(
    createRegistry({
      plugins: [...layouts, ...input.plugins],
      defaultLayoutId: layouts[0]!.id,
    }),
  );
  const selection: Selection = {
    overrides: {},
    layoutTag: layouts[0]!.tag!,
    ruleId: undefined,
    ...input.selection,
  };
  const layout = registry.defaultLayout;
  const boardCount = input.boardCount ?? 1;
  const boards = computeBoardsQuery({
    layout: layout.layout!,
    options: input.sections?.[layout.tag!] ?? layout.state?.empty(),
    size: input.size ?? 3,
    perBoardSeed: input.perBoardSeed ?? false,
    contents: input.contents ?? "seeded",
    seeds: input.seeds ?? Array.from({ length: boardCount }, (_, i) => i + 1),
  });
  const teams = input.teams ?? TWO_TEAMS_WITH_SPARE_COLOR;
  const snapshot: EngineSnapshot = {
    sections: input.sections ?? {},
    keptTags: input.keptTags ?? [],
    locals: new Map(Object.entries(input.locals ?? {})),
    boards,
    teams,
    icons: iconsNamed([]),
  };
  return {
    snapshot,
    resolution: resolveEnabled({ registry, selection, facts: { boards, teams } }),
  };
};
