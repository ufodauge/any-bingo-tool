import type { Op } from "@any-bingo/contract/op.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { CommandEnvelope } from "@any-bingo/contract/port.ts";
import { boardPort, type BoardCommand } from "@any-bingo/contract/ports/board.ts";
import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";

import { computeBoardsQuery } from "#/boards.ts";
import { isEnginePort } from "#/context.ts";
import { ExecutionError } from "#/failures.ts";
import { canRelocateTile, relocateSections } from "#/occupancy.ts";
import { sharedStateOf } from "#/pluginState.ts";
import type { EnabledResolution } from "#/scope.ts";
import { mixSeed } from "#/seed.ts";
import type { EngineSnapshot } from "#/snapshot.ts";
import { resetSections } from "#/transitions.ts";

export type Applied = {
  readonly snapshot: EngineSnapshot;
  readonly command: CommandEnvelope | undefined;
};

type AppliedResult = Result<Applied, ExecutionError>;

const layoutPluginOf = ({ active, slots }: EnabledResolution): AnyPluginDefinition | undefined =>
  active.pluginById(slots.layoutId);

const rebuildBoards = (
  snapshot: EngineSnapshot,
  layoutPlugin: AnyPluginDefinition | undefined,
  seeds: readonly number[],
): EngineSnapshot => {
  const { layout } = layoutPlugin ?? {};
  if (layoutPlugin === undefined || layout === undefined) return snapshot;
  return {
    ...snapshot,
    boards: computeBoardsQuery({
      layout,
      options: sharedStateOf(layoutPlugin, snapshot),
      size: snapshot.boards.size,
      perBoardSeed: snapshot.boards.perBoardSeed,
      contents: snapshot.boards.contents,
      seeds,
    }),
  };
};

const seedsOf = (snapshot: EngineSnapshot): number[] =>
  snapshot.boards.boards.map(({ seed }) => seed);

const reseededSeeds = (snapshot: EngineSnapshot, boardIndex: number): number[] => {
  const { perBoardSeed, boards } = snapshot.boards;
  const target = perBoardSeed ? boardIndex : 0;
  const next = mixSeed([boards[target]?.seed ?? 0, boardIndex]);
  return boards.map(({ seed }, i) => (!perBoardSeed || i === target ? next : seed));
};

const applyReseed = (
  snapshot: EngineSnapshot,
  resolution: EnabledResolution,
  { boardIndex }: BoardCommand,
): EngineSnapshot => {
  const layoutPlugin = layoutPluginOf(resolution);
  const reseeded = rebuildBoards(snapshot, layoutPlugin, reseededSeeds(snapshot, boardIndex));
  return {
    ...reseeded,
    sections: resetSections(
      reseeded.sections,
      {
        kind: "reseed",
        scope: snapshot.boards.perBoardSeed
          ? { kind: "board", index: boardIndex }
          : { kind: "all" },
        layoutSeedDependent: layoutPlugin?.layout?.seedDependent ?? false,
        keepRoundOnReseed: true,
      },
      resolution.registered,
    ),
  };
};

const applySetState = (
  snapshot: EngineSnapshot,
  resolution: EnabledResolution,
  origin: AnyPluginDefinition,
  value: unknown,
): AppliedResult => {
  if (origin.tag === undefined || origin.state === undefined) {
    return err(new ExecutionError({ kind: "no-state", pluginId: origin.id }));
  }
  const written: EngineSnapshot = {
    ...snapshot,
    sections: { ...snapshot.sections, [origin.tag]: value },
  };
  const isLayout = origin.id === resolution.slots.layoutId;
  return ok({
    snapshot: isLayout ? rebuildBoards(written, origin, seedsOf(written)) : written,
    command: undefined,
  });
};

const applySetLocal = (
  snapshot: EngineSnapshot,
  origin: AnyPluginDefinition,
  value: unknown,
): AppliedResult =>
  ok({
    snapshot: { ...snapshot, locals: new Map(snapshot.locals).set(origin.id, value) },
    command: undefined,
  });

const applyCommand = (
  snapshot: EngineSnapshot,
  resolution: EnabledResolution,
  origin: AnyPluginDefinition,
  op: Extract<Op, { readonly kind: "command" }>,
): AppliedResult => {
  const envelope: CommandEnvelope = { port: op.port, command: op.command, origin: origin.id };
  if (op.port === boardPort.id) {
    return ok({
      snapshot: applyReseed(snapshot, resolution, op.command as BoardCommand),
      command: envelope,
    });
  }
  if (isEnginePort(op.port)) return err(new ExecutionError({ kind: "no-command", port: op.port }));
  const provider = resolution.active.providerOf(op.port);
  if (provider === undefined)
    return err(new ExecutionError({ kind: "no-provider", port: op.port }));
  const { plugin, provision } = provider;
  const next = provision.apply(sharedStateOf(plugin, snapshot), op.command, {
    boards: snapshot.boards,
    teams: snapshot.teams,
  });
  const written: EngineSnapshot =
    plugin.tag === undefined
      ? snapshot
      : { ...snapshot, sections: { ...snapshot.sections, [plugin.tag]: next } };
  return ok({ snapshot: written, command: envelope });
};

export const applyOp = (
  snapshot: EngineSnapshot,
  resolution: EnabledResolution,
  origin: AnyPluginDefinition,
  op: Op,
): AppliedResult => {
  switch (op.kind) {
    case "set-state":
      return applySetState(snapshot, resolution, origin, op.value);
    case "set-local":
      return applySetLocal(snapshot, origin, op.value);
    case "command":
      return applyCommand(snapshot, resolution, origin, op);
    case "relocate-tile":
      return ok({
        snapshot: canRelocateTile(snapshot, resolution.active.plugins, op)
          ? relocateSections(snapshot, resolution.active.plugins, op)
          : snapshot,
        command: undefined,
      });
  }
};
