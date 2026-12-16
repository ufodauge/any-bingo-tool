import type { TileMark } from "@any-bingo/contract/appearance.ts";
import { NO_PALETTE_NUMBER, paletteColorOrNone } from "@any-bingo/contract/color.ts";
import {
  representativeColorOf,
  teamNumbersOf,
  type TeamNumber,
  type TeamsQuery,
} from "@any-bingo/contract/ports/teams.ts";
import { paintCommand, type TileColorCommand } from "@any-bingo/contract/ports/tileColor.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";

import { ruleKitMessages } from "#/messages.ts";
import {
  confirmDraft,
  declareWinner,
  discardDraft,
  isDraftedAt,
  phaseOf,
  placementsLeftOf,
  type Confirmation,
} from "#/turn/flow.ts";
import type { TurnPlan } from "#/turn/plan.ts";
import type { DraftEntry, TurnState } from "#/turn/state.ts";

export type TurnIntent =
  | { readonly kind: "declare-winner"; readonly team: TeamNumber }
  | { readonly kind: "confirm-draft" }
  | { readonly kind: "discard-draft" };

export const applyTurnIntent = (
  plan: TurnPlan,
  turn: TurnState,
  intent: TurnIntent,
): Confirmation => {
  switch (intent.kind) {
    case "declare-winner":
      return { turn: declareWinner(plan, turn, intent.team), confirmed: [] };
    case "confirm-draft":
      return confirmDraft(plan, turn);
    case "discard-draft":
      return { turn: discardDraft(turn), confirmed: [] };
  }
};

export type TurnControlsInput<I> = {
  readonly plan: TurnPlan;
  readonly turn: TurnState;
  readonly teams: TeamsQuery;
  readonly wrap: (intent: TurnIntent) => I;
};

export const turnControls = <I>({
  plan,
  turn,
  teams,
  wrap,
}: TurnControlsInput<I>): ViewNode<I>[] => {
  const teamNumbers = teamNumbersOf(teams);
  if (phaseOf(plan, turn).kind === "awaiting-winner") {
    return teamNumbers.map((team) => ({
      kind: "button",
      icon: "crown",
      label: ruleKitMessages.declareWinner(team),
      intent: wrap({ kind: "declare-winner", team }),
      tint: paletteColorOrNone(representativeColorOf(teams, team)),
    }));
  }
  return [
    ...teamNumbers.map((team): ViewNode<I> => ({
      kind: "counter",
      label: ruleKitMessages.placementsLeft(team),
      value: placementsLeftOf(plan, turn, teams, team),
      mark: paletteColorOrNone(representativeColorOf(teams, team)),
    })),
    {
      kind: "button",
      icon: "eraser",
      label: ruleKitMessages.discardDraft,
      intent: wrap({ kind: "discard-draft" }),
      disabled: turn.draft.length === 0,
      prominence: "quiet",
    },
    {
      kind: "button",
      icon: "check",
      label: ruleKitMessages.confirmDraft,
      intent: wrap({ kind: "confirm-draft" }),
    },
  ];
};

export const draftMarkAt = (
  turn: TurnState,
  boardIndex: number,
  key: number,
): TileMark | undefined => (isDraftedAt(turn, boardIndex, key) ? "draft" : undefined);

/**
 * @example paintCommandsOf([{ team: 1, boardIndex: 0, key: 4 }], teams) // => [{ kind: "paint", boardIndex: 0, keys: [4], color: 1 }]
 */
export const paintCommandsOf = (
  confirmed: readonly DraftEntry[],
  teams: TeamsQuery,
): TileColorCommand[] => {
  const groups = Map.groupBy(confirmed, ({ team, boardIndex }) => `${team}:${boardIndex}`);
  return [...groups.values()].flatMap((entries) => {
    const { team, boardIndex } = entries[0]!;
    const color = representativeColorOf(teams, team);
    return color === NO_PALETTE_NUMBER
      ? []
      : [
          paintCommand(
            boardIndex,
            entries.map(({ key }) => key),
            color,
          ),
        ];
  });
};
