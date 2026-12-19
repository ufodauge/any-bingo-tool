import type { ViewNode } from "@any-bingo/contract/view.ts";

export const nodeOfKind = <I, K extends ViewNode<I>["kind"]>(
  nodes: readonly ViewNode<I>[] | undefined,
  kind: K,
): Extract<ViewNode<I>, { kind: K }> | undefined =>
  nodes?.find((node): node is Extract<ViewNode<I>, { kind: K }> => node.kind === kind);
