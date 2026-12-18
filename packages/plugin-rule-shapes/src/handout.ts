import type { DocBlock, DocCell } from "@any-bingo/contract/doc.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { Enforcement } from "@any-bingo/rule-kit/enforcement.ts";
import {
  diagramOfPattern,
  flowListOf,
  handoutOf,
  teamColorsOf,
  turnGmBlocks,
} from "@any-bingo/rule-kit/handout/handout.ts";
import type { HandoutSlots } from "@any-bingo/rule-kit/handout/markdown.ts";
import type { Guide } from "@any-bingo/rule-kit/turn/guide.ts";

import { SIDE_MIN } from "#/grid.ts";
import markdown from "#/handout.md" with { type: "text" };
import { shapesMessages } from "#/messages.ts";
import { RESET_SCORE, WIN_SCORE } from "#/milestones.ts";
import { PLUS_TAKES, SHAPE_IDS, SHAPE_PATTERNS, SHAPE_POINTS, type ShapeId } from "#/shapes.ts";

const { handout } = shapesMessages;

export type ShapesHandoutFacts = {
  readonly label: string;
  readonly size: number;
  readonly teams: TeamsQuery;
  readonly guide: Guide<unknown>;
  readonly enforcement: Enforcement;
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

const rotatedShapeNames = (): string[] =>
  SHAPE_IDS.filter((id) => SHAPE_PATTERNS[id].variants.length > 1).map(
    (id) => shapesMessages.shapeNames[id],
  );

export type ShapesHandoutSlots = HandoutSlots<
  "size" | "sizeMin" | "winScore" | "resetScore" | "rotatedShapes",
  "blocking",
  "teamColors" | "flow" | "shapeTable" | "turnGm"
>;

export const shapesHandout = ({
  label,
  size,
  teams,
  guide,
  enforcement,
}: ShapesHandoutFacts): DocBlock[] =>
  handoutOf({
    title: label,
    icon: "shapes",
    markdown,
    slots: {
      values: {
        size,
        sizeMin: SIDE_MIN,
        winScore: WIN_SCORE,
        resetScore: RESET_SCORE,
        rotatedShapes: shapesMessages.nameList(rotatedShapeNames()),
      },
      flags: { blocking: enforcement === "block" },
      fragments: {
        teamColors: [teamColorsOf(teams)],
        flow: [flowListOf(guide)],
        shapeTable: [shapeTableOf()],
        turnGm: turnGmBlocks(),
      },
    } satisfies ShapesHandoutSlots,
  });
