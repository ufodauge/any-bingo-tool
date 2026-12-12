import { useStore } from "jotai";
import type { CSSProperties, ReactNode } from "react";

import { beginPointerTransaction } from "#/core/state/queryParams.ts";
import { settingsMessages } from "#/messages/settings.ts";
import { editUnit } from "#/plugins/layout-shape/edit.ts";
import { layoutShapePlugin } from "#/plugins/layout-shape/index.tsx";
import type { ShapeState } from "#/plugins/layout-shape/shape.ts";

import styles from "#/features/settings/ShapeGrid.module.css";

type Props = { shape: ShapeState };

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
      aria-label={settingsMessages.layoutMode.outline}
      className={styles.grid}
      style={{ "--columns": width, "--rows": height } as CSSProperties}
    >
      {present.map((on, u) => (
        <button
          key={u}
          type="button"
          data-cell={u}
          aria-pressed={on === 1}
          aria-label={`${(u % width) + 1}, ${Math.floor(u / width) + 1}`}
          className={styles.cell}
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
