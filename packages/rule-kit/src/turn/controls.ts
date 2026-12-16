import type { TileMark } from "@any-bingo/contract/appearance.ts";
import { NO_PALETTE_NUMBER, type ColorRef } from "@any-bingo/contract/color.ts";
import {
  representativeColorOf,
  type TeamNumber,
  type TeamsQuery,
} from "@any-bingo/contract/ports/teams.ts";
import { paintCommand, type TileColorCommand } from "@any-bingo/contract/ports/tileColor.ts";

import { teamColorRef } from "#/ownership.ts";
import {
  confirmDraft,
  declareWinner,
  discardDraft,
  draftedAt,
  isDraftedAt,
  phaseOf,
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

export const draftMarkAt = (
  turn: TurnState,
  boardIndex: number,
  key: number,
): TileMark | undefined => (isDraftedAt(turn, boardIndex, key) ? "draft" : undefined);

export const draftPreviewAt = (
  turn: TurnState,
  teams: TeamsQuery,
  boardIndex: number,
  key: number,
): ColorRef | undefined => {
  const drafted = draftedAt(turn, boardIndex, key);
  return drafted === undefined ? undefined : teamColorRef(teams, drafted.team);
};

export const idleMarkOf = (plan: TurnPlan, turn: TurnState): TileMark | undefined =>
  phaseOf(plan, turn).kind === "awaiting-winner" ? "idle" : undefined;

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
