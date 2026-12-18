import type { Op, Verdict } from "@any-bingo/contract/op.ts";
import { ALLOW, deny } from "@any-bingo/contract/op.ts";
import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import type { Ghost } from "@any-bingo/contract/tool.ts";
import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";
import type { InputValue } from "@any-bingo/contract/view.ts";

import { execute, unchangedExecution, type Execution } from "#/execution.ts";
import { ExecutionError } from "#/failures.ts";
import { blockingDenialOf, denialsOf, envelopesOf } from "#/judging.ts";
import { contextOfPlugin, type EngineScope } from "#/scope.ts";
import type { ToolEntry } from "#/tools.ts";

export type GestureProgress = { readonly execution: Execution; readonly memo: unknown };

const listensTo = ({ tool }: ToolEntry, target: Target): boolean =>
  tool.listensTo.includes(target.kind);

const ignored = (scope: EngineScope, memo: unknown): GestureProgress => ({
  execution: unchangedExecution(scope.snapshot),
  memo,
});

const runOps = (
  scope: EngineScope,
  entry: ToolEntry,
  ops: readonly Op[],
): Result<Execution, ExecutionError> => execute({ scope, origin: entry.plugin.id, ops });

export const clickTool = (
  scope: EngineScope,
  entry: ToolEntry,
  target: Target,
): Result<Execution, ExecutionError> => {
  if (!listensTo(entry, target) || entry.tool.click === undefined) {
    return ok(unchangedExecution(scope.snapshot));
  }
  return runOps(scope, entry, entry.tool.click(contextOfPlugin(scope, entry.plugin), target));
};

const stepOf = (
  scope: EngineScope,
  entry: ToolEntry,
  step: { readonly ops: readonly Op[]; readonly memo: unknown },
): Result<GestureProgress, ExecutionError> => {
  const execution = runOps(scope, entry, step.ops);
  return execution.ok ? ok({ execution: execution.value, memo: step.memo }) : execution;
};

export const pressTool = (
  scope: EngineScope,
  entry: ToolEntry,
  target: Target,
): Result<GestureProgress, ExecutionError> =>
  !listensTo(entry, target) || entry.tool.press === undefined
    ? ok(ignored(scope, undefined))
    : stepOf(scope, entry, entry.tool.press(contextOfPlugin(scope, entry.plugin), target));

export const enterTool = (
  scope: EngineScope,
  entry: ToolEntry,
  target: Target,
  memo: unknown,
): Result<GestureProgress, ExecutionError> =>
  !listensTo(entry, target) || entry.tool.enter === undefined
    ? ok(ignored(scope, memo))
    : stepOf(scope, entry, entry.tool.enter(contextOfPlugin(scope, entry.plugin), target, memo));

export const isGrabbable = (scope: EngineScope, entry: ToolEntry, target: Target): boolean =>
  listensTo(entry, target) &&
  entry.tool.grabbable?.(contextOfPlugin(scope, entry.plugin), target) === true;

export const ghostOf = (scope: EngineScope, entry: ToolEntry, target: Target): Ghost | undefined =>
  isGrabbable(scope, entry, target)
    ? entry.tool.ghost?.(contextOfPlugin(scope, entry.plugin), target)
    : undefined;

export const isDroppable = (
  scope: EngineScope,
  entry: ToolEntry,
  target: Target,
  memo: unknown,
): boolean =>
  listensTo(entry, target) &&
  entry.tool.droppable?.(contextOfPlugin(scope, entry.plugin), target, memo) === true;

export const releaseTool = (
  scope: EngineScope,
  entry: ToolEntry,
  target: Target,
  memo: unknown,
): Result<Execution, ExecutionError> =>
  !listensTo(entry, target) || entry.tool.release === undefined
    ? ok(unchangedExecution(scope.snapshot))
    : runOps(scope, entry, entry.tool.release(contextOfPlugin(scope, entry.plugin), target, memo));

export const applyIntent = (
  scope: EngineScope,
  pluginId: PluginId,
  intent: unknown,
  input: InputValue,
): Result<Execution, ExecutionError> => {
  const plugin = scope.resolution.active.pluginById(pluginId);
  if (plugin === undefined) {
    return err(new ExecutionError({ kind: "unknown-origin", origin: pluginId }));
  }
  const ops = plugin.handleIntent?.(contextOfPlugin(scope, plugin), intent, input) ?? [];
  return execute({ scope, origin: plugin.id, ops });
};

const opsOfPress = (scope: EngineScope, entry: ToolEntry, target: Target): readonly Op[] => {
  const ctx = contextOfPlugin(scope, entry.plugin);
  if (entry.tool.click !== undefined) return entry.tool.click(ctx, target);
  return entry.tool.press?.(ctx, target).ops ?? [];
};

export const previewPress = (scope: EngineScope, entry: ToolEntry, target: Target): Verdict => {
  if (!listensTo(entry, target)) return ALLOW;
  const denials = denialsOf(scope, envelopesOf(entry.plugin.id, opsOfPress(scope, entry, target)));
  if (blockingDenialOf(denials) !== undefined) return deny("block");
  return denials.length > 0 ? deny("hint") : ALLOW;
};
