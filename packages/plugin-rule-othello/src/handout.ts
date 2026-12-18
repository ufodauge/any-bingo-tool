import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { flowListOf, handoutOf } from "@any-bingo/rule-kit/handout/handout.ts";
import type { HandoutSlots } from "@any-bingo/rule-kit/handout/markdown.ts";
import type { Guide } from "@any-bingo/rule-kit/turn/guide.ts";

import markdown from "#/handout.md" with { type: "text" };

export type OthelloHandoutFacts = {
  readonly label: string;
  readonly guide: Guide<unknown>;
};

export type OthelloHandoutSlots = HandoutSlots<never, never, "flow">;

export const othelloHandout = ({ label, guide }: OthelloHandoutFacts): DocBlock[] =>
  handoutOf({
    title: label,
    icon: "replace",
    markdown,
    slots: {
      values: {},
      flags: {},
      fragments: { flow: [flowListOf(guide)] },
    } satisfies OthelloHandoutSlots,
  });
