import type { DocBlock } from "@any-bingo/contract/doc.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import {
  flowListOf,
  handoutOf,
  teamColorsOf,
  turnGmBlocks,
} from "@any-bingo/rule-kit/handout/handout.ts";
import type { HandoutSlots } from "@any-bingo/rule-kit/handout/markdown.ts";
import type { Guide } from "@any-bingo/rule-kit/turn/guide.ts";

import markdown from "#/handout.md" with { type: "text" };
import { othelloMessages } from "#/messages.ts";

export type OthelloHandoutFacts = {
  readonly label: string;
  readonly size: number;
  readonly sizes: readonly number[];
  readonly teams: TeamsQuery;
  readonly guide: Guide<unknown>;
  readonly hasBigTiles: boolean;
};

export type OthelloHandoutSlots = HandoutSlots<
  "size" | "sizes",
  "bigTiles",
  "teamColors" | "flow" | "turnGm"
>;

export const othelloSlotsOf = ({
  size,
  sizes,
  teams,
  guide,
  hasBigTiles,
}: OthelloHandoutFacts): OthelloHandoutSlots => ({
  values: { size, sizes: othelloMessages.sizeList(sizes) },
  flags: { bigTiles: hasBigTiles },
  fragments: {
    teamColors: [teamColorsOf(teams)],
    flow: [flowListOf(guide)],
    turnGm: turnGmBlocks(),
  },
});

export const othelloHandout = (facts: OthelloHandoutFacts): DocBlock[] =>
  handoutOf({
    title: facts.label,
    icon: "replace",
    markdown,
    slots: othelloSlotsOf(facts),
  });
