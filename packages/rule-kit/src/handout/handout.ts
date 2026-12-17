import { paletteColor } from "@any-bingo/contract/color.ts";
import type { DocBlock, DocDiagram } from "@any-bingo/contract/doc.ts";
import type { IconName } from "@any-bingo/contract/icon.ts";
import { ownerOf, type TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { FlowStep } from "@any-bingo/contract/view.ts";

import type { Pattern } from "#/board/patterns.ts";
import { ruleKitMessages } from "#/messages.ts";

export const HANDOUT_SECTION_IDS = [
  "goal",
  "setup",
  "flow",
  "placement",
  "scoring",
  "ending",
  "gm",
] as const;

export type HandoutSectionId = (typeof HANDOUT_SECTION_IDS)[number];

export type HandoutSections = { readonly [Id in HandoutSectionId]?: readonly DocBlock[] };

export type HandoutInput = {
  readonly title: string;
  readonly icon: IconName;
  readonly sections: HandoutSections;
};

export const handoutOf = ({ title, icon, sections }: HandoutInput): DocBlock[] => [
  { kind: "heading", level: 1, text: title, icon },
  ...HANDOUT_SECTION_IDS.flatMap((id): DocBlock[] => {
    const blocks = sections[id] ?? [];
    return blocks.length === 0
      ? []
      : [{ kind: "heading", level: 2, text: ruleKitMessages.handoutHeadings[id] }, ...blocks];
  }),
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

export const turnGmBullets = (): DocBlock =>
  bulletsOf([
    ruleKitMessages.gmDeclareWinner,
    ruleKitMessages.gmConfirm,
    ruleKitMessages.gmUndoDraft,
    ruleKitMessages.gmOverride,
    ruleKitMessages.gmNewGame,
  ]);
