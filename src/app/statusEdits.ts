import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { TileContents } from "@any-bingo/contract/ports/board.ts";
import type { Lattice } from "@any-bingo/contract/topology/topology.ts";
import { jsonEqual } from "@any-bingo/contract/util/equal.ts";
import { randomSeedNumber } from "@any-bingo/contract/util/random.ts";
import { chosenLayoutOf } from "@any-bingo/engine/enabling.ts";
import type { Registry } from "@any-bingo/engine/registry.ts";
import type { EngineSnapshot } from "@any-bingo/engine/snapshot.ts";
import {
  removePaletteColor,
  type BoardCount,
  type GameStatus,
  type SeedScope,
} from "@any-bingo/engine/status.ts";
import { resetSections, type ResetEvent } from "@any-bingo/engine/transitions.ts";
import { fullShape } from "@any-bingo/plugin-layout-shape/shape.ts";

import { LAYOUT_NORMAL_ID, LAYOUT_RANDOM_RECTS_ID, LAYOUT_SHAPE_ID } from "#/app/plugins.ts";

export type LayoutMode = "normal" | "random-square" | "random" | "shape";

type RandomRectsOptions = { readonly squareOnly: boolean };

const layoutPluginOf = (registry: Registry, id: string): AnyPluginDefinition =>
  registry.pluginById(id)!;

const stateOf = (status: GameStatus, plugin: AnyPluginDefinition): unknown =>
  status.sections[plugin.tag!] ?? plugin.state?.empty();

const latticeOfStatus = (status: GameStatus, registry: Registry): Lattice => {
  const plugin = chosenLayoutOf(registry, status.core.layoutTag);
  return plugin.layout!.lattice({ options: stateOf(status, plugin), size: status.core.boardSize });
};

const isSameLattice = (a: Lattice, b: Lattice): boolean =>
  a.width === b.width && a.height === b.height;

const resetIfLatticeChanged = (
  prev: GameStatus,
  next: GameStatus,
  registry: Registry,
): GameStatus =>
  isSameLattice(latticeOfStatus(prev, registry), latticeOfStatus(next, registry))
    ? next
    : { ...next, sections: resetSections(next.sections, LAYOUT_CHANGE, registry.plugins) };

const LAYOUT_CHANGE: ResetEvent = { kind: "layout-change" };

export const layoutModeOf = (status: GameStatus, registry: Registry): LayoutMode => {
  const layout = chosenLayoutOf(registry, status.core.layoutTag);
  switch (layout.id) {
    case LAYOUT_SHAPE_ID:
      return "shape";
    case LAYOUT_RANDOM_RECTS_ID:
      return (stateOf(status, layout) as RandomRectsOptions).squareOnly
        ? "random-square"
        : "random";
    default:
      return "normal";
  }
};

const isDefaultState = (status: GameStatus, plugin: AnyPluginDefinition): boolean =>
  status.sections[plugin.tag!] === undefined ||
  jsonEqual(status.sections[plugin.tag!], plugin.state!.empty());

const withLayout = (
  status: GameStatus,
  plugin: AnyPluginDefinition,
  sections: GameStatus["sections"],
): GameStatus => ({ core: { ...status.core, layoutTag: plugin.tag! }, sections });

export const withLayoutMode = (
  status: GameStatus,
  mode: LayoutMode,
  registry: Registry,
): GameStatus => {
  const normal = layoutPluginOf(registry, LAYOUT_NORMAL_ID);
  const rects = layoutPluginOf(registry, LAYOUT_RANDOM_RECTS_ID);
  const shape = layoutPluginOf(registry, LAYOUT_SHAPE_ID);
  const { boardSize } = status.core;
  const next = ((): GameStatus => {
    switch (mode) {
      case "normal":
        return withLayout(status, normal, status.sections);
      case "random-square":
      case "random":
        return withLayout(status, rects, {
          ...status.sections,
          [rects.tag!]: { squareOnly: mode === "random-square" } satisfies RandomRectsOptions,
        });
      case "shape":
        return withLayout(
          status,
          shape,
          isDefaultState(status, shape)
            ? { ...status.sections, [shape.tag!]: fullShape(boardSize, boardSize) }
            : status.sections,
        );
    }
  })();
  return resetIfLatticeChanged(status, next, registry);
};

export const withDefaultLayout = (status: GameStatus, registry: Registry): GameStatus =>
  resetIfLatticeChanged(
    status,
    withLayout(status, registry.defaultLayout, status.sections),
    registry,
  );

export const withBoardSize = (
  status: GameStatus,
  size: number,
  registry: Registry,
): GameStatus => ({
  core: { ...status.core, boardSize: size },
  sections: resetSections(status.sections, LAYOUT_CHANGE, registry.plugins),
});

export const withBoardCount = (status: GameStatus, count: BoardCount): GameStatus => ({
  ...status,
  core: { ...status.core, boardCount: count },
});

export const withContents = (status: GameStatus, contents: TileContents): GameStatus => ({
  ...status,
  core: { ...status.core, contents },
});

export const withCarried = (status: GameStatus, tag: number, carried: boolean): GameStatus => {
  const others = status.core.keptTags.filter((keptTag) => keptTag !== tag);
  return {
    ...status,
    core: {
      ...status.core,
      keptTags: carried ? others : [...others, tag].toSorted((a, b) => a - b),
    },
  };
};

export const withRuleTag = (status: GameStatus, ruleTag: number): GameStatus => ({
  ...status,
  core: { ...status.core, ruleTag },
});

const nonNegativeSeed = (seed: number): number => Math.max(seed, 0);

const randomSeed = (): number => nonNegativeSeed(randomSeedNumber());

export const withBoardSeed = (status: GameStatus, boardIndex: number, seed: number): GameStatus => {
  const bounded = nonNegativeSeed(seed);
  if (boardIndex === 0) return { ...status, core: { ...status.core, seed: bounded } };
  const extraBoardSeeds = Array.from(
    { length: Math.max(status.core.extraBoardSeeds.length, boardIndex) },
    (_, i) => (i === boardIndex - 1 ? bounded : (status.core.extraBoardSeeds[i] ?? randomSeed())),
  );
  return { ...status, core: { ...status.core, extraBoardSeeds } };
};

const reseedEventOf = (
  status: GameStatus,
  registry: Registry,
  boardIndex: number | undefined,
): ResetEvent => ({
  kind: "reseed",
  scope: boardIndex === undefined ? { kind: "all" } : { kind: "board", index: boardIndex },
  layoutSeedDependent: chosenLayoutOf(registry, status.core.layoutTag).layout!.seedDependent,
  keepRoundOnReseed: status.core.keepRoundOnReseed,
});

const withReset = (status: GameStatus, event: ResetEvent, registry: Registry): GameStatus => ({
  ...status,
  sections: resetSections(status.sections, event, registry.plugins),
});

export const withRerolledSeed = (
  status: GameStatus,
  registry: Registry,
  boardIndex: number | undefined,
  seed: number = randomSeed(),
): GameStatus =>
  withReset(
    withBoardSeed(status, boardIndex ?? 0, seed),
    reseedEventOf(status, registry, boardIndex),
    registry,
  );

export const withSeedScope = (
  status: GameStatus,
  scope: SeedScope,
  registry: Registry,
): GameStatus => {
  const extraBoardSeeds = Array.from(
    { length: 1 },
    (_, i) => status.core.extraBoardSeeds[i] ?? randomSeed(),
  );
  const scoped: GameStatus = {
    ...status,
    core: { ...status.core, seedScope: scope, extraBoardSeeds },
  };
  const laterBoards = Array.from(
    { length: Math.max(status.core.boardCount - 1, 0) },
    (_, i) => i + 1,
  );
  return laterBoards.reduce(
    (current, boardIndex) =>
      withReset(current, reseedEventOf(current, registry, boardIndex), registry),
    scoped,
  );
};

export const withoutPaletteColor = (
  status: GameStatus,
  index: number,
  registry: Registry,
): GameStatus => removePaletteColor(status, index, registry.plugins);

export const statusAfterExecution = (
  status: GameStatus,
  before: EngineSnapshot,
  after: EngineSnapshot,
): GameStatus => {
  const sections = after.sections === before.sections ? status.sections : { ...after.sections };
  if (after.boards === before.boards)
    return sections === status.sections ? status : { ...status, sections };
  const seeds = after.boards.boards.map(({ seed }) => seed);
  const extraBoardSeeds = after.boards.perBoardSeed
    ? Array.from(
        { length: Math.max(status.core.extraBoardSeeds.length, seeds.length - 1) },
        (_, i) => seeds[i + 1] ?? status.core.extraBoardSeeds[i]!,
      )
    : status.core.extraBoardSeeds;
  return {
    core: { ...status.core, seed: seeds[0] ?? status.core.seed, extraBoardSeeds },
    sections,
  };
};
