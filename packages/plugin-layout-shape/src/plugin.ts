import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "@any-bingo/contract/limits.ts";
import { NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import { numberInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import { layoutShapeMessages } from "#/messages.ts";
import { clampShapeSize, fullShape, resizeShape, setPresent, type ShapeState } from "#/shape.ts";
import { shapeState } from "#/state.ts";

type ShapeIntent =
  | { readonly kind: "set-width" }
  | { readonly kind: "set-height" }
  | { readonly kind: "reset-shape" }
  | { readonly kind: "set-unit"; readonly unit: number; readonly value: 0 | 1 };

type ShapeMemo = { readonly value: 0 | 1 };

type LayoutShapeShape = {
  readonly state: ShapeState;
  readonly intent: ShapeIntent;
  readonly memo: ShapeMemo;
};

type LayoutShapeContext = ContextOf<LayoutShapeShape>;

const SET_WIDTH: ShapeIntent = { kind: "set-width" };
const SET_HEIGHT: ShapeIntent = { kind: "set-height" };
const RESET_SHAPE: ShapeIntent = { kind: "reset-shape" };

const unitTargetOf = (target: Target) => (target.kind === "unit" ? target : undefined);

const writeUnit = (ctx: LayoutShapeContext, unit: number, value: 0 | 1) => {
  const next = setPresent(ctx.state, unit, value);
  return next === ctx.state ? NO_OPS : [ctx.setState(next)];
};

const valueToDragFrom = (shape: ShapeState, unit: number): 0 | 1 => (shape.present[unit] ? 0 : 1);

const settingsViewOf = ({ state: shape }: LayoutShapeContext): readonly ViewNode<ShapeIntent>[] => [
  {
    kind: "group",
    arrangement: "column",
    children: [
      {
        kind: "group",
        arrangement: "row",
        children: [
          {
            kind: "number",
            icon: "move-horizontal",
            label: layoutShapeMessages.width,
            value: shape.width,
            min: SHAPE_SIZE_MIN,
            max: SHAPE_SIZE_MAX,
            intent: SET_WIDTH,
          },
          {
            kind: "number",
            icon: "move-vertical",
            label: layoutShapeMessages.height,
            value: shape.height,
            min: SHAPE_SIZE_MIN,
            max: SHAPE_SIZE_MAX,
            intent: SET_HEIGHT,
          },
          {
            kind: "button",
            icon: "grid-3x3",
            label: layoutShapeMessages.resetShape,
            intent: RESET_SHAPE,
          },
        ],
      },
      {
        kind: "toggle-grid",
        label: layoutShapeMessages.outline,
        columns: shape.width,
        cells: shape.present.map((on, unit) => ({
          label: layoutShapeMessages.cell(
            (unit % shape.width) + 1,
            Math.floor(unit / shape.width) + 1,
          ),
          pressed: on === 1,
          intentToOn: { kind: "set-unit", unit, value: 1 },
          intentToOff: { kind: "set-unit", unit, value: 0 },
        })),
      },
    ],
  },
];

export const layoutShapePlugin = definePlugin<LayoutShapeShape>({
  id: "layout-shape",
  tag: 3,
  label: layoutShapeMessages.label,
  icon: "hexagon",
  slot: "layout",
  state: shapeState,
  layout: {
    seedDependent: false,
    lattice: ({ options }) => ({ width: options.width, height: options.height }),
    compute: ({ options }) => {
      const { width, height } = options;
      const units = Array.from({ length: width * height }, (_, u) => u);
      const rects = units
        .filter((u) => options.present[u])
        .map((u) => ({ x: u % width, y: Math.floor(u / width), width: 1, height: 1 }));
      const present = Uint8Array.from(units, (u) => (options.present[u] ? 1 : 0));
      return { lattice: { width, height }, present, rects, contentSlots: rects.length };
    },
  },
  tools: [
    {
      id: "edit",
      label: layoutShapeMessages.editTool,
      icon: "shapes",
      listensTo: ["unit"],
      onlyWhenOwnSlotActive: true,
      press: (ctx, target) => {
        const unit = unitTargetOf(target)?.unit;
        if (unit === undefined) return { ops: NO_OPS, memo: { value: 1 } };
        const value = valueToDragFrom(ctx.state, unit);
        return { ops: writeUnit(ctx, unit, value), memo: { value } };
      },
      enter: (ctx, target, memo) => {
        const unit = unitTargetOf(target)?.unit;
        return { ops: unit === undefined ? NO_OPS : writeUnit(ctx, unit, memo.value), memo };
      },
    },
  ],
  views: {
    settings: { group: "grid", render: settingsViewOf },
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "set-width": {
        const width = numberInputOf(input);
        return width === undefined
          ? NO_OPS
          : [ctx.setState(resizeShape(ctx.state, clampShapeSize(width), ctx.state.height))];
      }
      case "set-height": {
        const height = numberInputOf(input);
        return height === undefined
          ? NO_OPS
          : [ctx.setState(resizeShape(ctx.state, ctx.state.width, clampShapeSize(height)))];
      }
      case "reset-shape":
        return [ctx.setState(fullShape(ctx.state.width, ctx.state.height))];
      case "set-unit":
        return writeUnit(ctx, intent.unit, intent.value);
    }
  },
});
