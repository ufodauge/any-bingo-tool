import type { DocBlock } from "@any-bingo/contract/doc.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { handoutOf, teamColorsOf } from "@any-bingo/rule-kit/handout/handout.ts";
import type { HandoutSlots } from "@any-bingo/rule-kit/handout/markdown.ts";

import markdown from "#/handout.md" with { type: "text" };

export type BingoHandoutFacts = {
  readonly label: string;
  readonly size: number;
  readonly teams: TeamsQuery;
};

export type BingoHandoutSlots = HandoutSlots<"size", never, "teamColors">;

export const bingoSlotsOf = ({ size, teams }: BingoHandoutFacts): BingoHandoutSlots => ({
  values: { size },
  flags: {},
  fragments: { teamColors: [teamColorsOf(teams)] },
});

export const bingoHandout = (facts: BingoHandoutFacts): DocBlock[] =>
  handoutOf({ title: facts.label, icon: "grid-3x3", markdown, slots: bingoSlotsOf(facts) });
