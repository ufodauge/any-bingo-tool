import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { handoutOf } from "@any-bingo/rule-kit/handout/handout.ts";
import type { HandoutSlots } from "@any-bingo/rule-kit/handout/markdown.ts";

import markdown from "#/handout.md" with { type: "text" };

export type BingoHandoutFacts = {
  readonly label: string;
};

export type BingoHandoutSlots = HandoutSlots;

export const bingoHandout = ({ label }: BingoHandoutFacts): DocBlock[] =>
  handoutOf({
    title: label,
    icon: "grid-3x3",
    markdown,
    slots: { values: {}, flags: {}, fragments: {} } satisfies BingoHandoutSlots,
  });
