import type { DocBlock } from "@any-bingo/contract/doc.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { Enforcement } from "@any-bingo/rule-kit/enforcement.ts";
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
  readonly enforcement: Enforcement;
  readonly hasBigTiles: boolean;
};

export type OthelloHandoutSlots = HandoutSlots<
  "size" | "sizes",
  "bigTiles" | "blocking",
  "teamColors" | "flow" | "turnGm"
>;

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
    markdown,
    slots: {
      values: { size, sizes: othelloMessages.sizeList(sizes) },
      flags: { bigTiles: hasBigTiles, blocking: enforcement === "block" },
      fragments: {
        teamColors: [teamColorsOf(teams)],
        flow: [flowListOf(guide)],
        turnGm: turnGmBlocks(),
      },
    } satisfies OthelloHandoutSlots,
  });
