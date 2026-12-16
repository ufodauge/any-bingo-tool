import { int, list } from "@any-bingo/contract/codec/codec.ts";
import { CUSTOM_POINTS_COUNT_MAX, CUSTOM_POINT_MAX } from "@any-bingo/contract/limits.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { resetsBoard, resetsEveryBoard, type SharedStateDecl } from "@any-bingo/contract/state.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";

import { customPointsMessages } from "#/messages.ts";
import { pointAt, updatePointAt } from "#/points.ts";

type CustomPointsIntent =
  | { readonly kind: "step"; readonly teamIndex: number; readonly delta: number }
  | { readonly kind: "reset"; readonly teamIndex: number };

type CustomPointsShape = {
  readonly state: number[];
  readonly intent: CustomPointsIntent;
};

type CustomPointsContext = ContextOf<CustomPointsShape>;

const isZero = (point: number): boolean => point === 0;

export const customPointsState: SharedStateDecl<number[]> = {
  codec: list(int({ max: CUSTOM_POINT_MAX }), {
    max: CUSTOM_POINTS_COUNT_MAX,
    omitTrailing: isZero,
  }),
  lifetime: "round",
  empty: () => [],
  reset: (points, scope) =>
    resetsEveryBoard(scope) ? [] : points.map((point, i) => (resetsBoard(scope, i) ? 0 : point)),
};

const isTeamWithPoints = (teamIndex: number): boolean =>
  teamIndex >= 0 && teamIndex < CUSTOM_POINTS_COUNT_MAX;

const counterOf = (
  points: readonly number[],
  teamIndex: number,
): readonly ViewNode<CustomPointsIntent>[] => [
  {
    kind: "group",
    label: customPointsMessages.group,
    arrangement: "row",
    children: [
      {
        kind: "button",
        icon: "minus",
        label: customPointsMessages.decrease,
        intent: { kind: "step", teamIndex, delta: -1 },
      },
      { kind: "counter", label: customPointsMessages.group, value: pointAt(points, teamIndex) },
      {
        kind: "button",
        icon: "plus",
        label: customPointsMessages.increase,
        intent: { kind: "step", teamIndex, delta: 1 },
      },
      {
        kind: "button",
        icon: "refresh-cw",
        label: customPointsMessages.reset,
        intent: { kind: "reset", teamIndex },
      },
    ],
  },
];

const changePoint = (
  ctx: CustomPointsContext,
  teamIndex: number,
  update: (value: number) => number,
): readonly Op[] =>
  isTeamWithPoints(teamIndex)
    ? [ctx.setState(updatePointAt(ctx.state, teamIndex, update))]
    : NO_OPS;

export const customPointsPlugin = definePlugin<CustomPointsShape>({
  id: "custom-points",
  tag: 13,
  label: customPointsMessages.label,
  icon: "calculator",
  state: customPointsState,
  views: {
    teamColumn: (ctx, teamIndex) => counterOf(ctx.state, teamIndex),
  },
  handleIntent: (ctx, intent) => {
    switch (intent.kind) {
      case "step":
        return changePoint(ctx, intent.teamIndex, (value) => value + intent.delta);
      case "reset":
        return changePoint(ctx, intent.teamIndex, () => 0);
    }
  },
});
