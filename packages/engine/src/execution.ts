import type { Op } from "@any-bingo/contract/op.ts";
import type { AnyPluginDefinition, PluginId } from "@any-bingo/contract/plugin.ts";
import type { CommandEnvelope } from "@any-bingo/contract/port.ts";
import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";

import { applyOp } from "#/applyOp.ts";
import { ExecutionError, REACTION_ROUND_LIMIT } from "#/failures.ts";
import { blockingDenialOf, denialsOf, envelopesOf, hintsOf, type Denial } from "#/judging.ts";
import { contextOfPlugin, type EnabledResolution, type EngineScope } from "#/scope.ts";
import type { EngineSnapshot } from "#/snapshot.ts";

export type Execution = {
  readonly before: EngineSnapshot;
  readonly after: EngineSnapshot;
  readonly applied: readonly CommandEnvelope[];
  readonly hints: readonly Denial[];
};

export type ExecutionInput = {
  readonly scope: EngineScope;
  readonly origin: PluginId;
  readonly ops: readonly Op[];
};

type Progress = {
  readonly snapshot: EngineSnapshot;
  readonly applied: readonly CommandEnvelope[];
};

export const unchangedExecution = (snapshot: EngineSnapshot): Execution => ({
  before: snapshot,
  after: snapshot,
  applied: [],
  hints: [],
});

const applyOpsFrom = (
  resolution: EnabledResolution,
  origin: AnyPluginDefinition,
  ops: readonly Op[],
  start: EngineSnapshot,
): Result<Progress, ExecutionError> => {
  let progress: Progress = { snapshot: start, applied: [] };
  for (const op of ops) {
    const result = applyOp(progress.snapshot, resolution, origin, op);
    if (!result.ok) return result;
    const { snapshot, command } = result.value;
    progress = {
      snapshot,
      applied: command === undefined ? progress.applied : [...progress.applied, command],
    };
  }
  return ok(progress);
};

const reactionRound = (
  resolution: EnabledResolution,
  progress: Progress,
  fresh: readonly CommandEnvelope[],
): Result<Progress & { readonly fresh: readonly CommandEnvelope[] }, ExecutionError> => {
  const scope: EngineScope = { snapshot: progress.snapshot, resolution };
  let current: Progress = { snapshot: progress.snapshot, applied: [] };
  for (const plugin of resolution.active.plugins) {
    const ops = plugin.react?.(contextOfPlugin(scope, plugin), fresh) ?? [];
    const result = applyOpsFrom(resolution, plugin, ops, current.snapshot);
    if (!result.ok) return result;
    current = {
      snapshot: result.value.snapshot,
      applied: [...current.applied, ...result.value.applied],
    };
  }
  return ok({
    snapshot: current.snapshot,
    applied: [...progress.applied, ...current.applied],
    fresh: current.applied,
  });
};

const settleReactions = (
  resolution: EnabledResolution,
  progress: Progress,
  fresh: readonly CommandEnvelope[],
  round: number,
): Result<Progress, ExecutionError> => {
  if (fresh.length === 0) return ok(progress);
  if (round >= REACTION_ROUND_LIMIT) {
    return err(new ExecutionError({ kind: "reaction-limit", limit: REACTION_ROUND_LIMIT }));
  }
  const next = reactionRound(resolution, progress, fresh);
  return next.ok ? settleReactions(resolution, next.value, next.value.fresh, round + 1) : next;
};

export const execute = ({
  scope,
  origin,
  ops,
}: ExecutionInput): Result<Execution, ExecutionError> => {
  const originPlugin = scope.resolution.active.pluginById(origin);
  if (originPlugin === undefined)
    return err(new ExecutionError({ kind: "unknown-origin", origin }));
  const denials = denialsOf(scope, envelopesOf(origin, ops));
  const blocking = blockingDenialOf(denials);
  if (blocking !== undefined) {
    return err(
      new ExecutionError({ kind: "denied", by: blocking.plugin, command: blocking.command }),
    );
  }
  const direct = applyOpsFrom(scope.resolution, originPlugin, ops, scope.snapshot);
  if (!direct.ok) return direct;
  const settled = settleReactions(scope.resolution, direct.value, direct.value.applied, 0);
  if (!settled.ok) return settled;
  return ok({
    before: scope.snapshot,
    after: settled.value.snapshot,
    applied: settled.value.applied,
    hints: hintsOf(denials),
  });
};
