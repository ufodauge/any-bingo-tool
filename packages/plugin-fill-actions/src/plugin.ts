import type { TileRef } from "@any-bingo/contract/appearance.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort, topologyOf } from "@any-bingo/contract/ports/board.ts";
import { colorCountOf, teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { paintCommand, tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";
import {
  booleanInputOf,
  numberInputOf,
  type Choice,
  type MenuSection,
  type ViewNode,
} from "@any-bingo/contract/view.ts";

import {
  computeTargets,
  fingerprintOf,
  targetCandidates,
  type CellTarget,
  type TargetParams,
} from "#/cellActions.ts";
import { CELL_TARGETS, menuPrefsLocal, type MenuPrefs } from "#/menuPrefs.ts";
import { fillActionsMessages } from "#/messages.ts";
import { swatchLabelsOf, unpaintedAndPalette } from "#/swatches.ts";

type FillActionsIntent =
  | { readonly kind: "choose-color" }
  | { readonly kind: "choose-target" }
  | { readonly kind: "toggle-overwrite" }
  | { readonly kind: "choose-count" }
  | { readonly kind: "run"; readonly boardIndex: number; readonly key: number };

const CHOOSE_COLOR: FillActionsIntent = { kind: "choose-color" };
const CHOOSE_TARGET: FillActionsIntent = { kind: "choose-target" };
const TOGGLE_OVERWRITE: FillActionsIntent = { kind: "toggle-overwrite" };
const CHOOSE_COUNT: FillActionsIntent = { kind: "choose-count" };

type FillActionsShape = {
  readonly local: MenuPrefs;
  readonly intent: FillActionsIntent;
  readonly ports: readonly [typeof tileColorPort];
};

type FillActionsContext = ContextOf<FillActionsShape>;

const TARGET_CHOICES: Readonly<Record<CellTarget, Choice>> = {
  self: { icon: "square", label: fillActionsMessages.targetSelf },
  neighbors: { icon: "move", label: fillActionsMessages.targetNeighbors },
  random: { icon: "shuffle", label: fillActionsMessages.targetRandom },
};

const COUNT_MIN = 1;

type MenuPlan = {
  readonly params: TargetParams;
  readonly colorCount: number;
  readonly candidateCount: number;
  readonly count: number;
};

const planOf = (ctx: FillActionsContext, boardIndex: number, key: number): MenuPlan | undefined => {
  const board = ctx.read(boardPort).boards[boardIndex];
  if (board === undefined) return undefined;
  const topology = topologyOf(board);
  const colorCount = colorCountOf(ctx.read(teamsPort));
  const { target, overwrite, color: chosenColor, count: chosenCount } = ctx.local;
  const params: TargetParams = {
    target,
    overwrite,
    key,
    row: ctx.read(tileColorPort)[boardIndex] ?? [],
    neighbors: topology.neighbors(key),
    allKeys: topology.tiles.map((tile) => tile.key),
    color: Math.min(chosenColor, colorCount),
  };
  const candidateCount = targetCandidates(params).length;
  const count = clamp(chosenCount, { min: COUNT_MIN, max: Math.max(candidateCount, COUNT_MIN) });
  return { params, colorCount, candidateCount, count };
};

const menuNodesOf = (
  { params, colorCount, candidateCount, count }: MenuPlan,
  at: TileRef,
): readonly ViewNode<FillActionsIntent>[] => [
  {
    kind: "swatches",
    label: fillActionsMessages.section,
    colors: unpaintedAndPalette(colorCount),
    itemLabels: swatchLabelsOf(colorCount),
    shape: "fill",
    selected: params.color,
    intent: CHOOSE_COLOR,
  },
  {
    kind: "segmented",
    label: fillActionsMessages.targetsLabel,
    options: CELL_TARGETS.map((target) => TARGET_CHOICES[target]),
    selected: CELL_TARGETS.indexOf(params.target),
    intent: CHOOSE_TARGET,
  },
  {
    kind: "group",
    arrangement: "row",
    children: [
      {
        kind: "toggle",
        icon: "layers",
        label: fillActionsMessages.overwrite,
        pressed: params.overwrite,
        intent: TOGGLE_OVERWRITE,
      },
      ...(params.target === "random"
        ? [
            {
              kind: "number",
              icon: "hash",
              label: fillActionsMessages.count,
              value: count,
              min: COUNT_MIN,
              max: Math.max(candidateCount, COUNT_MIN),
              intent: CHOOSE_COUNT,
            } satisfies ViewNode<FillActionsIntent>,
          ]
        : []),
      ...(candidateCount > 0
        ? [
            {
              kind: "button",
              icon: "brush",
              label: fillActionsMessages.run,
              closesMenu: true,
              intent: { kind: "run", boardIndex: at.boardIndex, key: at.tile.key },
            } satisfies ViewNode<FillActionsIntent>,
          ]
        : []),
    ],
  },
];

const cellMenuOf = (
  ctx: FillActionsContext,
  at: TileRef,
): MenuSection<FillActionsIntent> | undefined => {
  const plan = planOf(ctx, at.boardIndex, at.tile.key);
  return plan === undefined
    ? undefined
    : {
        label: fillActionsMessages.section,
        icon: "paint-bucket",
        children: menuNodesOf(plan, at),
      };
};

const runOpsOf = (ctx: FillActionsContext, boardIndex: number, key: number): readonly Op[] => {
  const plan = planOf(ctx, boardIndex, key);
  if (plan === undefined) return NO_OPS;
  const random = ctx.random(
    boardIndex,
    key,
    plan.params.color,
    plan.count,
    fingerprintOf(plan.params.row),
  );
  const keys = computeTargets({ ...plan.params, count: plan.count }, () => random.next());
  return keys.length === 0
    ? NO_OPS
    : [ctx.command(tileColorPort, paintCommand(boardIndex, keys, plan.params.color))];
};

const withPrefs = (ctx: FillActionsContext, patch: Partial<MenuPrefs>): readonly Op[] => [
  ctx.setLocal({ ...ctx.local, ...patch }),
];

export const fillActionsPlugin = definePlugin<FillActionsShape>({
  id: "fill-actions",
  label: fillActionsMessages.label,
  icon: "mouse-pointer-click",
  enabledByDefault: true,
  local: menuPrefsLocal,
  consumes: [tileColorPort],
  views: { cellMenu: cellMenuOf },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "choose-color": {
        const color = numberInputOf(input);
        return color === undefined ? NO_OPS : withPrefs(ctx, { color });
      }
      case "choose-target": {
        const target = CELL_TARGETS[numberInputOf(input) ?? -1];
        return target === undefined ? NO_OPS : withPrefs(ctx, { target });
      }
      case "toggle-overwrite": {
        const overwrite = booleanInputOf(input);
        return overwrite === undefined ? NO_OPS : withPrefs(ctx, { overwrite });
      }
      case "choose-count": {
        const count = numberInputOf(input);
        return count === undefined
          ? withPrefs(ctx, { count: COUNT_MIN })
          : withPrefs(ctx, { count: Math.max(COUNT_MIN, Math.trunc(count)) });
      }
      case "run":
        return runOpsOf(ctx, intent.boardIndex, intent.key);
    }
  },
});
