import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { TileMove } from "@any-bingo/contract/state.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import type { Result } from "@any-bingo/contract/util/result.ts";
import type { InputValue } from "@any-bingo/contract/view.ts";
import type { Execution } from "@any-bingo/engine/execution.ts";
import type { ExecutionError } from "@any-bingo/engine/failures.ts";
import {
  applyIntent,
  clickTool,
  enterTool,
  pressTool,
  releaseTool,
  type GestureProgress,
} from "@any-bingo/engine/gestures.ts";
import { moveTile } from "@any-bingo/engine/tileMove.ts";
import type { ToolEntry } from "@any-bingo/engine/tools.ts";
import { atom } from "jotai";

import { commitLocalsAtom } from "#/app/localState.ts";
import { engineScopeAtom } from "#/app/scope.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { statusAfterExecution } from "#/app/statusEdits.ts";

const commitExecutionAtom = atom(null, (get, set, { before, after }: Execution): void => {
  const status = get(gameStatusAtom);
  const next = statusAfterExecution(status, before, after);
  if (next !== status) set(gameStatusAtom, next);
  set(commitLocalsAtom, after.locals);
});

const reportUnexpected = (error: ExecutionError): void => {
  if (error.problem.kind !== "denied") console.error(error);
};

const executionOutcomeAtom = atom(
  null,
  (_get, set, result: Result<Execution, ExecutionError>): boolean => {
    if (!result.ok) {
      reportUnexpected(result.error);
      return false;
    }
    set(commitExecutionAtom, result.value);
    return true;
  },
);

export const clickToolAtom = atom(null, (get, set, entry: ToolEntry, target: Target): void => {
  set(executionOutcomeAtom, clickTool(get(engineScopeAtom), entry, target));
});

export const pressToolAtom = atom(
  null,
  (get, set, entry: ToolEntry, target: Target): GestureProgress["memo"] => {
    const result = pressTool(get(engineScopeAtom), entry, target);
    if (!result.ok) {
      set(executionOutcomeAtom, result);
      return undefined;
    }
    set(commitExecutionAtom, result.value.execution);
    return result.value.memo;
  },
);

export const enterToolAtom = atom(
  null,
  (get, set, entry: ToolEntry, target: Target, memo: unknown): unknown => {
    const result = enterTool(get(engineScopeAtom), entry, target, memo);
    if (!result.ok) {
      set(executionOutcomeAtom, result);
      return memo;
    }
    set(commitExecutionAtom, result.value.execution);
    return result.value.memo;
  },
);

export const releaseToolAtom = atom(
  null,
  (get, set, entry: ToolEntry, target: Target, memo: unknown): void => {
    set(executionOutcomeAtom, releaseTool(get(engineScopeAtom), entry, target, memo));
  },
);

export const applyIntentAtom = atom(
  null,
  (get, set, pluginId: PluginId, intent: unknown, input: InputValue): void => {
    set(executionOutcomeAtom, applyIntent(get(engineScopeAtom), pluginId, intent, input));
  },
);

export const moveTileAtom = atom(null, (get, set, move: TileMove): void => {
  set(commitExecutionAtom, moveTile(get(engineScopeAtom), move));
});
