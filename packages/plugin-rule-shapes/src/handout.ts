import type { DocBlock, DocCell } from "@any-bingo/contract/doc.ts";
import { diagramOfPattern, flowListOf, handoutOf } from "@any-bingo/rule-kit/handout/handout.ts";
import type { HandoutSlots } from "@any-bingo/rule-kit/handout/markdown.ts";
import type { Guide } from "@any-bingo/rule-kit/turn/guide.ts";

import markdown from "#/handout.md" with { type: "text" };
import { shapesMessages } from "#/messages.ts";
import { PLUS_TAKES, SHAPE_IDS, SHAPE_PATTERNS, SHAPE_POINTS, type ShapeId } from "#/shapes.ts";

const { handout } = shapesMessages;

export type ShapesHandoutFacts = {
  readonly label: string;
  readonly guide: Guide<unknown>;
};

const effectOf = (id: ShapeId): string =>
  id === "plus" ? handout.effects.plus(PLUS_TAKES) : handout.effects[id];

const textCell = (text: string): DocCell => ({ kind: "text", text });

const shapeRowOf = (id: ShapeId): DocCell[] => [
  {
    kind: "diagram",
    diagram: diagramOfPattern(SHAPE_PATTERNS[id].variants[0]!, shapesMessages.shapeNames[id]),
  },
  textCell(shapesMessages.shapeNames[id]),
  textCell(String(SHAPE_POINTS[id])),
  textCell(effectOf(id)),
];

export const shapeTableOf = (): DocBlock => ({
  kind: "table",
  header: handout.tableHeader,
  rows: SHAPE_IDS.map(shapeRowOf),
});

export type ShapesHandoutSlots = HandoutSlots<never, never, "flow" | "shapeTable">;

export const shapesHandout = ({ label, guide }: ShapesHandoutFacts): DocBlock[] =>
  handoutOf({
    title: label,
    icon: "shapes",
    markdown,
    slots: {
      values: {},
      flags: {},
      fragments: { flow: [flowListOf(guide)], shapeTable: [shapeTableOf()] },
    } satisfies ShapesHandoutSlots,
  });
