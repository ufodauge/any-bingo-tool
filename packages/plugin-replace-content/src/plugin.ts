import {
  keyCountOf,
  keyedRowsState,
  valueAt,
  withKeyedValues,
  type KeyedRows,
} from "@any-bingo/contract/keyed.ts";
import { PIECE_ICON_MAX } from "@any-bingo/contract/limits.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort, topologyOf } from "@any-bingo/contract/ports/board.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import {
  booleanInputOf,
  numberInputOf,
  type Choice,
  type ViewNode,
} from "@any-bingo/contract/view.ts";
import {
  CELL_TARGETS,
  computeTargets,
  countFromInput,
  countRangeOf,
  fingerprintOf,
  targetCandidates,
  type CellTarget,
  type TargetParams,
} from "@any-bingo/rule-kit/cellTargets.ts";

import { candidatesOf, pickRandomReplacement } from "#/candidates.ts";
import { NO_CHOSEN_ICON, iconPrefsLocal, type IconPrefs } from "#/iconPrefs.ts";
import { replaceContentMessages } from "#/messages.ts";

export const REPLACE_CONTENT_VALUE_MAX = PIECE_ICON_MAX + 1;

type TileAddress = { readonly boardIndex: number; readonly key: number };

type ReplaceContentIntent =
  | { readonly kind: "choose" }
  | { readonly kind: "choose-target" }
  | { readonly kind: "toggle-overwrite" }
  | { readonly kind: "choose-count" }
  | ({ readonly kind: "pick-random" } & TileAddress)
  | ({ readonly kind: "clear" } & TileAddress)
  | ({ readonly kind: "run" } & TileAddress);

const CHOOSE: ReplaceContentIntent = { kind: "choose" };
const CHOOSE_TARGET: ReplaceContentIntent = { kind: "choose-target" };
const TOGGLE_OVERWRITE: ReplaceContentIntent = { kind: "toggle-overwrite" };
const CHOOSE_COUNT: ReplaceContentIntent = { kind: "choose-count" };

type ReplaceContentShape = {
  readonly state: KeyedRows;
  readonly local: IconPrefs;
  readonly intent: ReplaceContentIntent;
};

const TARGET_CHOICES: Readonly<Record<CellTarget, Choice>> = {
  self: { icon: "square", label: replaceContentMessages.targetSelf },
  neighbors: { icon: "move", label: replaceContentMessages.targetNeighbors },
  random: { icon: "shuffle", label: replaceContentMessages.targetRandom },
};

type ReplaceContentContext = ContextOf<ReplaceContentShape>;

export const replaceContentState = keyedRowsState({
  keySpace: "tile",
  lifetime: "round",
  valueMax: REPLACE_CONTENT_VALUE_MAX,
  movesWithTile: true,
});

const replaceTilesOp = (
  ctx: ReplaceContentContext,
  boardIndex: number,
  keys: readonly number[],
  value: number,
): Op => {
  const boards = ctx.read(boardPort);
  return ctx.setState(
    withKeyedValues(
      ctx.state,
      { boardIndex, keys, value },
      {
        boardCount: boards.boards.length,
        keyCount: keyCountOf({ width: boards.size, height: boards.size }, "tile"),
      },
    ),
  );
};

const isValueInRange = (ctx: ReplaceContentContext, value: number): boolean =>
  Number.isInteger(value) && value >= 0 && value <= ctx.read(iconsPort).items.length;

const NO_REPLACEMENT = 0;

const resourceOf = (value: number): number | undefined =>
  value === NO_REPLACEMENT ? undefined : value - 1;

const chosenValueOf = (ctx: ReplaceContentContext): number =>
  isValueInRange(ctx, ctx.local.chosen) ? ctx.local.chosen : NO_CHOSEN_ICON;

const paramsOf = (
  ctx: ReplaceContentContext,
  { boardIndex, key }: TileAddress,
): TargetParams | undefined => {
  const board = ctx.read(boardPort).boards[boardIndex];
  if (board === undefined) return undefined;
  const topology = topologyOf(board);
  return {
    target: ctx.local.target,
    overwrite: ctx.local.overwrite,
    key,
    row: ctx.state[boardIndex] ?? [],
    empty: NO_REPLACEMENT,
    value: chosenValueOf(ctx),
    neighbors: topology.neighbors(key),
    allKeys: topology.tiles.map((tile) => tile.key),
  };
};

const runNodeOf = (
  params: TargetParams,
  address: TileAddress,
): readonly ViewNode<ReplaceContentIntent>[] => [
  {
    kind: "button",
    icon: "replace",
    label: replaceContentMessages.run,
    prominence: "primary",
    disabled: params.value === NO_CHOSEN_ICON || targetCandidates(params).length <= 0,
    closesMenu: true,
    intent: { kind: "run", ...address },
  },
];

const targetNodesOf = (
  ctx: ReplaceContentContext,
  params: TargetParams,
): readonly ViewNode<ReplaceContentIntent>[] => [
  {
    kind: "segmented",
    label: replaceContentMessages.targetsLabel,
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
        label: replaceContentMessages.overwrite,
        pressed: params.overwrite,
        intent: TOGGLE_OVERWRITE,
      },
      ...(params.target === "random"
        ? [
            {
              kind: "number",
              icon: "hash",
              label: replaceContentMessages.count,
              ...countRangeOf(ctx.local.count, targetCandidates(params).length),
              intent: CHOOSE_COUNT,
            } satisfies ViewNode<ReplaceContentIntent>,
          ]
        : []),
    ],
  },
];

const menuChildren = (
  ctx: ReplaceContentContext,
  address: TileAddress,
): readonly ViewNode<ReplaceContentIntent>[] => {
  const params = paramsOf(ctx, address);
  const value = valueAt(ctx.state, address.boardIndex, address.key);
  const candidates = candidatesOf(ctx.read(iconsPort).items);
  return [
    {
      kind: "group",
      arrangement: "row",
      children: [
        { kind: "resource-image", resource: resourceOf(value) },
        {
          kind: "button",
          icon: "dice-5",
          label: replaceContentMessages.random,
          intent: { kind: "pick-random", ...address },
          disabled: candidates.length === 0,
        },
        ...(value === NO_REPLACEMENT
          ? []
          : [
              {
                kind: "button",
                icon: "undo-2",
                label: replaceContentMessages.clear,
                intent: { kind: "clear", ...address },
              } satisfies ViewNode<ReplaceContentIntent>,
            ]),
      ],
    },
    {
      kind: "resource-choices",
      label: replaceContentMessages.choices,
      items: candidates.map(({ index }) => index),
      selected: resourceOf(chosenValueOf(ctx)),
      presentation: "inline",
      intent: CHOOSE,
    },
    ...(params === undefined ? [] : [...targetNodesOf(ctx, params), ...runNodeOf(params, address)]),
  ];
};

const runOps = (ctx: ReplaceContentContext, address: TileAddress): readonly Op[] => {
  const params = paramsOf(ctx, address);
  if (params === undefined || params.value === NO_CHOSEN_ICON) return NO_OPS;
  const candidateCount = targetCandidates(params).length;
  const count = countRangeOf(ctx.local.count, candidateCount).value;
  const random = ctx.random(
    address.boardIndex,
    address.key,
    params.value,
    count,
    fingerprintOf(params.row),
  );
  const keys = computeTargets({ ...params, count }, () => random.next());
  return keys.length === 0 ? NO_OPS : [replaceTilesOp(ctx, address.boardIndex, keys, params.value)];
};

const withPrefs = (ctx: ReplaceContentContext, patch: Partial<IconPrefs>): readonly Op[] => [
  ctx.setLocal({ ...ctx.local, ...patch }),
];

export const replaceContentPlugin = definePlugin<ReplaceContentShape>({
  id: "replace-content",
  tag: 23,
  label: replaceContentMessages.label,
  icon: "replace",
  state: replaceContentState,
  local: iconPrefsLocal,
  layer: "content",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const index = resourceOf(valueAt(ctx.state, boardIndex, tile.key));
    const known = index !== undefined && index < ctx.read(iconsPort).items.length;
    return known ? { content: { kind: "resource", index }, marks: ["replaced"] } : undefined;
  },
  views: {
    cellMenu: (ctx, { boardIndex, tile }) => ({
      label: replaceContentMessages.section,
      icon: "replace",
      children: menuChildren(ctx, { boardIndex, key: tile.key }),
    }),
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "choose": {
        const resource = numberInputOf(input);
        return resource !== undefined && isValueInRange(ctx, resource + 1)
          ? withPrefs(ctx, { chosen: resource + 1 })
          : NO_OPS;
      }
      case "choose-target": {
        const target = CELL_TARGETS[numberInputOf(input) ?? -1];
        return target === undefined ? NO_OPS : withPrefs(ctx, { target });
      }
      case "toggle-overwrite": {
        const overwrite = booleanInputOf(input);
        return overwrite === undefined ? NO_OPS : withPrefs(ctx, { overwrite });
      }
      case "choose-count":
        return withPrefs(ctx, { count: countFromInput(input) });
      case "clear":
        return [replaceTilesOp(ctx, intent.boardIndex, [intent.key], NO_REPLACEMENT)];
      case "pick-random": {
        const current = chosenValueOf(ctx);
        const draws = ctx.local.draws;
        const random = ctx.random(intent.boardIndex, intent.key, current, draws);
        const picked = pickRandomReplacement(candidatesOf(ctx.read(iconsPort).items), current, () =>
          random.next(),
        );
        return picked === undefined ? NO_OPS : withPrefs(ctx, { chosen: picked, draws: draws + 1 });
      }
      case "run":
        return runOps(ctx, intent);
    }
  },
});
