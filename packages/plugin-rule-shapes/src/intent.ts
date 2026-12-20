import type { ContextOf } from "@any-bingo/contract/plugin.ts";
import type { TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import type { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { TurnIntent } from "@any-bingo/rule-kit/turn/controls.ts";

import type { ShapeId } from "#/shapes.ts";
import type { ShapesState } from "#/state.ts";

export type ShapesIntent =
  | { readonly kind: "turn"; readonly intent: TurnIntent }
  | { readonly kind: "set-enforcement" }
  | { readonly kind: "set-win-score" }
  | { readonly kind: "set-reset-score" }
  | { readonly kind: "set-shape-points"; readonly shape: ShapeId }
  | { readonly kind: "set-shape-effect"; readonly shape: ShapeId }
  | { readonly kind: "set-same-icon-rounds" }
  | { readonly kind: "set-same-icon-cells" }
  | { readonly kind: "pick-obstacle" }
  | { readonly kind: "new-game" }
  | { readonly kind: "use-reset"; readonly boardIndex: number }
  | { readonly kind: "grant-reset"; readonly team: TeamNumber };

export type ShapesShape = {
  readonly state: ShapesState;
  readonly intent: ShapesIntent;
  readonly ports: readonly [typeof tileColorPort];
};

export type ShapesContext = ContextOf<ShapesShape>;

export const SET_ENFORCEMENT: ShapesIntent = { kind: "set-enforcement" };

export const SET_WIN_SCORE: ShapesIntent = { kind: "set-win-score" };

export const SET_RESET_SCORE: ShapesIntent = { kind: "set-reset-score" };

export const SET_SAME_ICON_ROUNDS: ShapesIntent = { kind: "set-same-icon-rounds" };

export const SET_SAME_ICON_CELLS: ShapesIntent = { kind: "set-same-icon-cells" };

export const PICK_OBSTACLE: ShapesIntent = { kind: "pick-obstacle" };

export const NEW_GAME: ShapesIntent = { kind: "new-game" };

export const wrapTurn = (intent: TurnIntent): ShapesIntent => ({ kind: "turn", intent });
