export type TurnRole = "winner" | "loser";

export type Allowance = { readonly role: TurnRole; readonly limit: number };

export type Stage = readonly Allowance[];

export type TurnPlan = readonly Stage[];

/**
 * @example planOf([[{ role: "winner", limit: 2 }], [{ role: "loser", limit: 1 }]]).length // => 2
 */
export const planOf = (stages: readonly Stage[]): TurnPlan => stages;

export const OTHELLO_TURN_PLAN: TurnPlan = planOf([
  [{ role: "winner", limit: 2 }],
  [{ role: "loser", limit: 1 }],
]);

export const SHAPE_TURN_PLAN: TurnPlan = planOf([
  [
    { role: "winner", limit: 3 },
    { role: "loser", limit: 2 },
  ],
]);
