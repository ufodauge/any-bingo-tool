import { useStore } from "jotai";
import type { ReactNode } from "react";

import { beginPointerTransaction } from "#/core/state/queryParams.ts";
import { layoutShapePlugin } from "#/plugins/layout-shape/index.tsx";
import { editUnit } from "#/plugins/layout-shape/edit.ts";
import type { ShapeState } from "#/plugins/layout-shape/shape.ts";

type Props = { shape: ShapeState };

const DISABLE_BROWSER_TOUCH_GESTURES = { touchAction: "none" } as const;

const releasePointerCaptureIfHeld = (element: Element, pointerId: number) => {
  if (element.hasPointerCapture(pointerId)) {
    element.releasePointerCapture(pointerId);
  }
};

const isKeyboardActivation = (click: { detail: number }) => click.detail === 0;

export const ShapeGrid = ({ shape }: Props): ReactNode => {
  const store = useStore();
  const { width, height, present } = shape;
  return (
    <div
      role="group"
      aria-label="外形"
      className="grid w-fit gap-1 select-none"
      style={{
        gridTemplateColumns: `repeat(${width}, 1.5rem)`,
        gridTemplateRows: `repeat(${height}, 1.5rem)`,
        ...DISABLE_BROWSER_TOUCH_GESTURES,
      }}
    >
      {present.map((on, u) => (
        <button
          key={u}
          type="button"
          data-cell={u}
          aria-pressed={on === 1}
          aria-label={`${(u % width) + 1}, ${Math.floor(u / width) + 1}`}
          className={`cursor-pointer rounded-sm border-2 ${
            on
              ? "bg-primary border-primary"
              : "border-base-content/30 hover:bg-base-content/10 border-dashed bg-transparent"
          }`}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            releasePointerCaptureIfHeld(e.currentTarget, e.pointerId);
            beginPointerTransaction();
            editUnit(store, layoutShapePlugin, u, "down");
          }}
          onPointerEnter={(e) => {
            if (e.buttons === 1) {
              editUnit(store, layoutShapePlugin, u, "drag-enter");
            }
          }}
          onClick={(e) => {
            if (isKeyboardActivation(e)) {
              editUnit(store, layoutShapePlugin, u, "down");
            }
          }}
        />
      ))}
    </div>
  );
};
