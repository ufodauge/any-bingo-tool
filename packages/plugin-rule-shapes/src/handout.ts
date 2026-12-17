import type { DocBlock, DocCell } from "@any-bingo/contract/doc.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { Enforcement } from "@any-bingo/rule-kit/enforcement.ts";
import {
  bulletsOf,
  diagramOfPattern,
  flowListOf,
  handoutOf,
  paragraphOf,
  teamColorsOf,
  turnGmBullets,
} from "@any-bingo/rule-kit/handout/handout.ts";
import type { Guide } from "@any-bingo/rule-kit/turn/guide.ts";

import { SIDE_MIN } from "#/grid.ts";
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
    sections: {
      goal: [paragraphOf(handout.goal(WIN_SCORE))],
      setup: [bulletsOf([handout.board(size, SIDE_MIN), handout.teams]), teamColorsOf(teams)],
      flow: [paragraphOf(handout.flow), flowListOf(guide), paragraphOf(handout.flowEnd)],
      placement: [bulletsOf([handout.placing, handout.obstacle, handout.marks(enforcement)])],
      scoring: [
        shapeTableOf(),
        bulletsOf([
          handout.rotated(rotatedShapeNames()),
          handout.countOnce,
          handout.plusChain,
          handout.invincible,
          handout.vacancy,
          handout.order,
          handout.random,
          handout.reset(RESET_SCORE),
        ]),
      ],
      ending: [paragraphOf(handout.ending(WIN_SCORE))],
      gm: [turnGmBullets(), bulletsOf([handout.gmPick, handout.gmReset])],
    },
  });
