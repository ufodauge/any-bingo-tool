import type { DocBlock } from "@any-bingo/contract/doc.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import {
  bulletsOf,
  handoutOf,
  paragraphOf,
  teamColorsOf,
} from "@any-bingo/rule-kit/handout/handout.ts";

import { bingoMessages } from "#/messages.ts";

const { handout } = bingoMessages;

export type BingoHandoutFacts = {
  readonly label: string;
  readonly size: number;
  readonly teams: TeamsQuery;
};

export const bingoHandout = ({ label, size, teams }: BingoHandoutFacts): DocBlock[] =>
  handoutOf({
    title: label,
    icon: "grid-3x3",
    sections: {
      goal: [paragraphOf(handout.goal)],
      setup: [bulletsOf([handout.board(size), handout.teams]), teamColorsOf(teams)],
      placement: [paragraphOf(handout.placement)],
      scoring: [paragraphOf(handout.scoring)],
      ending: [paragraphOf(handout.ending)],
      gm: [paragraphOf(handout.gm)],
    },
  });
