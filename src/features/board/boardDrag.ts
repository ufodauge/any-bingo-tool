import type { Target } from "@any-bingo/contract/target.ts";
import type { Ghost } from "@any-bingo/contract/tool.ts";
import { isDroppable } from "@any-bingo/engine/gestures.ts";
import type { ToolEntry } from "@any-bingo/engine/tools.ts";
import { useDraggable, useDroppable } from "@dnd-kit/react";
import { useAtomValue } from "jotai";
import { createContext, useContext, type RefObject } from "react";

import { engineScopeAtom } from "#/app/scope.ts";

export type Grab = {
  readonly entry: ToolEntry;
  readonly target: Target;
  readonly memo: unknown;
  readonly ghost: Ghost | undefined;
};

export const GrabContext = createContext<Grab | undefined>(undefined);

type DragData = { readonly target: Target };

export const targetOfData = (data: Record<string, unknown> | undefined): Target | undefined =>
  (data as Partial<DragData> | undefined)?.target;

const idOf = (target: Target): string => JSON.stringify(target);

type Binding = {
  readonly ref: RefObject<HTMLElement | null>;
  readonly target: Target;
  readonly grabbable: boolean;
};

export const useGrabSource = ({ ref, target, grabbable }: Binding): { isGrabbed: boolean } => {
  const { isDragSource } = useDraggable({
    id: `grab:${idOf(target)}`,
    element: ref,
    data: { target } satisfies DragData,
    disabled: !grabbable,
  });
  return { isGrabbed: isDragSource };
};

export const useDropCandidate = ({
  ref,
  target,
}: Pick<Binding, "ref" | "target">): { isCandidate: boolean } => {
  const scope = useAtomValue(engineScopeAtom);
  const grab = useContext(GrabContext);
  const { isDropTarget } = useDroppable({
    id: `drop:${idOf(target)}`,
    element: ref,
    data: { target } satisfies DragData,
  });
  return {
    isCandidate:
      grab !== undefined && isDropTarget && isDroppable(scope, grab.entry, target, grab.memo),
  };
};
