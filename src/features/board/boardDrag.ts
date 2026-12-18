import type { TileMove } from "@any-bingo/contract/state.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import type { Ghost } from "@any-bingo/contract/tool.ts";
import { isDroppable } from "@any-bingo/engine/gestures.ts";
import { canMoveTile } from "@any-bingo/engine/tileMove.ts";
import type { ToolEntry } from "@any-bingo/engine/tools.ts";
import { PointerSensor, useDraggable, useDroppable } from "@dnd-kit/react";
import { useAtomValue } from "jotai";
import { createContext, useContext, type RefObject } from "react";

import { engineScopeAtom } from "#/app/scope.ts";

export type Grab =
  | {
      readonly kind: "tool";
      readonly entry: ToolEntry;
      readonly target: Target;
      readonly memo: unknown;
      readonly ghost: Ghost | undefined;
    }
  | { readonly kind: "tile-move"; readonly target: Target };

export const GrabContext = createContext<Grab | undefined>(undefined);

type DropData = { readonly target: Target };

type DragData = DropData & { readonly kind: Grab["kind"] };

export const dragDataOf = (data: Record<string, unknown> | undefined): DragData | undefined => {
  const { kind, target } = (data ?? {}) as Partial<DragData>;
  return kind === undefined || target === undefined ? undefined : { kind, target };
};

export const targetOfData = (data: Record<string, unknown> | undefined): Target | undefined =>
  (data as Partial<DropData> | undefined)?.target;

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
    data: { kind: "tool", target } satisfies DragData,
    disabled: !grabbable,
  });
  return { isGrabbed: isDragSource };
};

const startsOnHandle = (event: PointerEvent): boolean =>
  event.target instanceof Element && event.target.closest("[data-tile-handle]") !== null;

const HANDLE_SENSORS = [
  PointerSensor.configure({ preventActivation: (event) => !startsOnHandle(event) }),
];

export const useTileMoveSource = ({
  ref,
  target,
  movable,
}: Omit<Binding, "grabbable"> & { readonly movable: boolean }): { isGrabbed: boolean } => {
  const { isDragSource } = useDraggable({
    id: `move:${idOf(target)}`,
    element: ref,
    data: { kind: "tile-move", target } satisfies DragData,
    sensors: HANDLE_SENSORS,
    disabled: !movable,
  });
  return { isGrabbed: isDragSource };
};

export const tileMoveOf = (from: Target, to: Target): TileMove | undefined =>
  from.kind === "tile" && to.kind === "tile" && from.boardIndex === to.boardIndex
    ? { boardIndex: from.boardIndex, from: from.key, to: to.key }
    : undefined;

export const useDropCandidate = ({
  ref,
  target,
}: Pick<Binding, "ref" | "target">): { isCandidate: boolean } => {
  const scope = useAtomValue(engineScopeAtom);
  const grab = useContext(GrabContext);
  const { isDropTarget } = useDroppable({
    id: `drop:${idOf(target)}`,
    element: ref,
    data: { target } satisfies DropData,
  });
  if (grab === undefined || !isDropTarget) return { isCandidate: false };
  if (grab.kind === "tool") {
    return { isCandidate: isDroppable(scope, grab.entry, target, grab.memo) };
  }
  const move = tileMoveOf(grab.target, target);
  return { isCandidate: move !== undefined && canMoveTile(scope, move) };
};
