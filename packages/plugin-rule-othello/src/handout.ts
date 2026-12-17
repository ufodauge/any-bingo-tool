import type { DocBlock } from "@any-bingo/contract/doc.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { Enforcement } from "@any-bingo/rule-kit/enforcement.ts";
import {
  bulletsOf,
  flowListOf,
  handoutOf,
  paragraphOf,
  teamColorsOf,
  turnGmBullets,
} from "@any-bingo/rule-kit/handout/handout.ts";
import type { Guide } from "@any-bingo/rule-kit/turn/guide.ts";

import { othelloMessages } from "#/messages.ts";

const { handout } = othelloMessages;

export type OthelloHandoutFacts = {
  readonly label: string;
  readonly size: number;
  readonly sizes: readonly number[];
  readonly teams: TeamsQuery;
  readonly guide: Guide<unknown>;
  readonly enforcement: Enforcement;
  readonly hasBigTiles: boolean;
};

export const othelloHandout = ({
  label,
  size,
  sizes,
  teams,
  guide,
  enforcement,
  hasBigTiles,
}: OthelloHandoutFacts): DocBlock[] =>
  handoutOf({
    title: label,
    icon: "replace",
    sections: {
      goal: [paragraphOf(handout.goal)],
      setup: [bulletsOf([handout.board(size, sizes), handout.teams]), teamColorsOf(teams)],
      flow: [paragraphOf(handout.flow), flowListOf(guide), paragraphOf(handout.flowEnd)],
      placement: [
        bulletsOf([
          handout.vacantOnly,
          handout.firstTurn,
          handout.laterTurns,
          ...(hasBigTiles ? [handout.bigTiles] : []),
          handout.marks(enforcement),
        ]),
      ],
      scoring: [
        bulletsOf([
          handout.flipping,
          handout.flippingSimultaneous,
          ...(hasBigTiles ? [handout.flippingBigTiles] : []),
        ]),
      ],
      ending: [paragraphOf(handout.ending)],
      gm: [turnGmBullets()],
    },
  });
