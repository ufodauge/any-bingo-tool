import type { DecorationLayer, EdgeDecoration, TileDecoration, TileRef } from "#/appearance.ts";
import type { Condition } from "#/condition.ts";
import type { PluginContext } from "#/context.ts";
import type { DocBlock } from "#/doc.ts";
import type { IconName } from "#/icon.ts";
import type { LayoutDecl } from "#/layout.ts";
import type { Op, Verdict } from "#/op.ts";
import type { AnyPort, CommandEnvelope, Port } from "#/port.ts";
import type { BoardsQuery } from "#/ports/board.ts";
import type { TeamsQuery } from "#/ports/teams.ts";
import type { LocalStateDecl, SharedStateDecl } from "#/state.ts";
import type { TileMoveDecl } from "#/tileMove.ts";
import type { ToolDecl } from "#/tool.ts";
import type { EdgeId } from "#/topology/topology.ts";
import type { InputValue, MenuSection, Prompt, ViewNode } from "#/view.ts";

export type PluginId = string;

export type Slot = "layout" | "rule";

export type ProviderFacts = { readonly boards: BoardsQuery; readonly teams: TeamsQuery };

export type Provision<S> = {
  readonly port: AnyPort;
  query(state: S, facts: ProviderFacts): unknown;
  apply(state: S, command: unknown, facts: ProviderFacts): S;
};

export type ProvisionOf<S, Q, C> = {
  readonly port: Port<Q, C>;
  query(state: S, facts: ProviderFacts): Q;
  apply(state: S, command: C, facts: ProviderFacts): S;
};

export const provide = <S, Q, C>(provision: ProvisionOf<S, Q, C>): Provision<S> => provision;

export type Views<Ctx, I> = {
  boardHeader?(ctx: Ctx, boardIndex: number): readonly ViewNode<I>[];
  teamColumn?(ctx: Ctx, teamIndex: number): readonly ViewNode<I>[];
  guide?(ctx: Ctx): readonly ViewNode<I>[];
  handout?(ctx: Ctx): readonly DocBlock[];
  cellMenu?(ctx: Ctx, at: TileRef): MenuSection<I> | undefined;
  settings?(ctx: Ctx): readonly ViewNode<I>[];
  prompt?(ctx: Ctx): Prompt<I> | undefined;
};

export type PluginShape = {
  readonly state?: unknown;
  readonly local?: unknown;
  readonly intent?: unknown;
  readonly memo?: unknown;
  readonly ports?: readonly AnyPort[];
};

export type StateOf<X extends PluginShape> = X extends { readonly state: infer S } ? S : undefined;

export type LocalOf<X extends PluginShape> = X extends { readonly local: infer L } ? L : undefined;

export type IntentOf<X extends PluginShape> = X extends { readonly intent: infer I } ? I : never;

export type MemoOf<X extends PluginShape> = X extends { readonly memo: infer M } ? M : undefined;

export type PortsOf<X extends PluginShape> = X extends {
  readonly ports: infer R extends readonly AnyPort[];
}
  ? R
  : readonly [];

export type ContextOf<X extends PluginShape> = PluginContext<StateOf<X>, LocalOf<X>, PortsOf<X>>;

export type PluginDefinition<X extends PluginShape = PluginShape> = {
  readonly id: PluginId;
  readonly tag?: number;
  readonly label: string;
  readonly icon: IconName;
  readonly slot?: Slot;
  readonly enabledByDefault?: true;
  readonly conditions?: readonly Condition[];
  readonly allows?: readonly PluginId[];
  readonly state?: SharedStateDecl<StateOf<X>>;
  readonly local?: LocalStateDecl<LocalOf<X>>;
  readonly tileMove?: TileMoveDecl<StateOf<X>>;
  readonly consumes?: PortsOf<X>;
  readonly provides?: readonly Provision<StateOf<X>>[];
  readonly layout?: LayoutDecl<StateOf<X>>;
  readonly layer?: DecorationLayer;
  decorateTile?(ctx: ContextOf<X>, at: TileRef): TileDecoration | undefined;
  decorateEdge?(ctx: ContextOf<X>, boardIndex: number, edge: EdgeId): EdgeDecoration | undefined;
  readonly tools?: readonly ToolDecl<ContextOf<X>, IntentOf<X>, MemoOf<X>>[];
  readonly views?: Views<ContextOf<X>, IntentOf<X>>;
  handleIntent?(ctx: ContextOf<X>, intent: IntentOf<X>, input: InputValue): readonly Op[];
  judge?(ctx: ContextOf<X>, command: CommandEnvelope): Verdict;
  react?(ctx: ContextOf<X>, applied: readonly CommandEnvelope[]): readonly Op[];
};

export type AnyPluginDefinition = PluginDefinition<{
  readonly state: unknown;
  readonly local: unknown;
  readonly intent: unknown;
  readonly memo: unknown;
  readonly ports: readonly AnyPort[];
}>;

export const definePlugin = <X extends PluginShape>(
  definition: PluginDefinition<X>,
): PluginDefinition<X> => definition;

export const erasePlugin = <X extends PluginShape>(
  definition: PluginDefinition<X>,
): AnyPluginDefinition => definition as unknown as AnyPluginDefinition;
