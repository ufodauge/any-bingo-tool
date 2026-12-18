import { paletteColor } from "@any-bingo/contract/color.ts";
import type { DocBlock, DocDiagram } from "@any-bingo/contract/doc.ts";
import type { IconName } from "@any-bingo/contract/icon.ts";
import { ownerOf, type TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { FlowStep } from "@any-bingo/contract/view.ts";

import type { Pattern } from "#/board/patterns.ts";
import { blocksOfMarkdown, NO_SLOTS, type HandoutSlots } from "#/handout/markdown.ts";
import turnGmMarkdown from "#/handout/turnGm.md" with { type: "text" };
import { ruleKitMessages } from "#/messages.ts";

export type HandoutInput<
  Value extends string = never,
  Flag extends string = never,
  Fragment extends string = never,
> = {
  readonly title: string;
  readonly icon: IconName;
  readonly markdown: string;
  readonly slots: HandoutSlots<Value, Flag, Fragment>;
};

export const handoutOf = <Value extends string, Flag extends string, Fragment extends string>({
  title,
  icon,
  markdown,
  slots,
}: HandoutInput<Value, Flag, Fragment>): DocBlock[] => [
  { kind: "heading", level: 1, text: title, icon },
  ...blocksOfMarkdown(markdown, slots),
];

export const paragraphOf = (text: string): DocBlock => ({ kind: "paragraph", text });

export const bulletsOf = (texts: readonly string[]): DocBlock => ({
  kind: "list",
  ordered: false,
  items: texts.map((text) => ({ text })),
});

export const flowListOf = ({
  steps,
  current,
}: {
  readonly steps: readonly FlowStep[];
  readonly current: number;
}): DocBlock => ({
  kind: "list",
  ordered: true,
  current,
  items: steps.map(({ label, icon, tint }) => ({ text: label, icon, tint })),
});

export const teamColorsOf = (teams: TeamsQuery): DocBlock => ({
  kind: "list",
  ordered: false,
  items: teams.colorOwners.map((_, i) => ({
    tint: paletteColor(i + 1),
    text: ruleKitMessages.colorOwner(i + 1, ownerOf(teams, i + 1)),
  })),
});

export const diagramOfPattern = ({ width, cells }: Pattern, label: string): DocDiagram => ({
  label,
  columns: width,
  cells: cells.flat(),
});

export const turnGmBlocks = (): DocBlock[] => blocksOfMarkdown(turnGmMarkdown, NO_SLOTS);
