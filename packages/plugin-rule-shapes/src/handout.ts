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
import { shownCellCountOf } from "@any-bingo/rule-kit/iconCells.ts";
import type { Guide } from "@any-bingo/rule-kit/turn/guide.ts";

import { effectOfShape, type EffectId, type EffectSetup } from "#/effects.ts";
import { SIDE_MIN } from "#/grid.ts";
import markdown from "#/handout.md" with { type: "text" };
import { shapesMessages } from "#/messages.ts";
import { pointsOfShape, type Scoring } from "#/scoring.ts";
import { RANDOM_TAKE_CELLS, SHAPE_IDS, SHAPE_PATTERNS, type ShapeId } from "#/shapes.ts";

const { handout } = shapesMessages;

export type ShapesHandoutFacts = {
  readonly label: string;
  readonly size: number;
  readonly teams: TeamsQuery;
  readonly guide: Guide<unknown>;
  readonly enforcement: Enforcement;
  readonly scoring: Scoring;
  readonly effectSetup: EffectSetup;
};

const sameIconTextOf = ({ sameIconRounds, sameIconCells }: EffectSetup, size: number): string => {
  const cells = shownCellCountOf(sameIconCells, size * size);
  return cells >= size * size
    ? handout.effects.sameIcon(sameIconRounds)
    : handout.effects.sameIconCells(cells, sameIconRounds);
};

const effectTextsOf = (setup: EffectSetup, size: number): Record<EffectId, string> => ({
  none: handout.effects.none,
  "pick-obstacle": handout.effects.pickObstacle,
  "clear-obstacles": handout.effects.clearObstacles,
  "place-obstacle": handout.effects.placeObstacle,
  "take-random": handout.effects.takeRandom(RANDOM_TAKE_CELLS),
  invincible: handout.effects.invincible,
  "same-icon": sameIconTextOf(setup, size),
});

const textCell = (text: string): DocCell => ({ kind: "text", text });

const shapeRowOf = (
  scoring: Scoring,
  effectSetup: EffectSetup,
  size: number,
  id: ShapeId,
): DocCell[] => [
  {
    kind: "diagram",
    diagram: diagramOfPattern(SHAPE_PATTERNS[id].variants[0]!, shapesMessages.shapeNames[id]),
  },
  textCell(shapesMessages.shapeNames[id]),
  textCell(String(pointsOfShape(scoring, id))),
  textCell(effectTextsOf(effectSetup, size)[effectOfShape(effectSetup, id)]),
];

export const shapeTableOf = (
  scoring: Scoring,
  effectSetup: EffectSetup,
  size: number,
): DocBlock => ({
  kind: "table",
  header: handout.tableHeader,
  rows: SHAPE_IDS.map((id) => shapeRowOf(scoring, effectSetup, size, id)),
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

export const shapesSlotsOf = ({
  size,
  teams,
  guide,
  enforcement,
  scoring,
  effectSetup,
}: ShapesHandoutFacts): ShapesHandoutSlots => ({
  values: {
    size,
    sizeMin: SIDE_MIN,
    winScore: scoring.winScore,
    resetScore: scoring.resetScore,
    rotatedShapes: shapesMessages.nameList(rotatedShapeNames()),
  },
  flags: { blocking: enforcement === "block" },
  fragments: {
    teamColors: [teamColorsOf(teams)],
    flow: [flowListOf(guide)],
    shapeTable: [shapeTableOf(scoring, effectSetup, size)],
    turnGm: turnGmBlocks(),
  },
});

export const shapesHandout = (facts: ShapesHandoutFacts): DocBlock[] =>
  handoutOf({ title: facts.label, icon: "shapes", markdown, slots: shapesSlotsOf(facts) });
