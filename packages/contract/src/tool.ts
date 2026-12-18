import type { IconName } from "#/icon.ts";
import type { Op } from "#/op.ts";
import type { Target, TargetKind } from "#/target.ts";
import type { ViewNode } from "#/view.ts";

export type GestureStep<M> = { readonly ops: readonly Op[]; readonly memo: M };

export type Ghost =
  | { readonly kind: "tile"; readonly features: readonly number[] }
  | { readonly kind: "badge" };

export type ToolDecl<Ctx, I, M> = {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  readonly primary?: true;
  readonly listensTo: readonly TargetKind[];
  readonly onlyWhenOwnSlotActive?: true;
  readonly defaultWhenOwnSlotActive?: true;
  options?(ctx: Ctx): readonly ViewNode<I>[];
  grabbable?(ctx: Ctx, target: Target): boolean;
  ghost?(ctx: Ctx, target: Target): Ghost | undefined;
  droppable?(ctx: Ctx, target: Target, memo: M): boolean;
  click?(ctx: Ctx, target: Target): readonly Op[];
  press?(ctx: Ctx, target: Target): GestureStep<M>;
  enter?(ctx: Ctx, target: Target, memo: M): GestureStep<M>;
  release?(ctx: Ctx, target: Target, memo: M): readonly Op[];
};
