import type { ViewNode } from "@any-bingo/contract/view.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { useRef, type CSSProperties, type ReactNode } from "react";

import { beginPointerTransaction } from "#/core/state/queryParams.ts";
import { useIntentSink } from "#/core/view/context.ts";

import styles from "#/core/view/ToggleGridView.module.css";

type Node = Extract<ViewNode<unknown>, { kind: "toggle-grid" }>;

type Props = { node: Node };

type Drag = { readonly turnsOn: boolean };

const isKeyboardActivation = (click: { detail: number }) => click.detail === 0;

export const ToggleGridView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  const drag = useRef<Drag | undefined>(undefined);
  const sendTo = (cell: Node["cells"][number], turnsOn: boolean) =>
    send(turnsOn ? cell.intentToOn : cell.intentToOff, NO_INPUT);
  return (
    <div
      role="group"
      aria-label={node.label}
      className={styles.grid}
      style={{ "--columns": node.columns } as CSSProperties}
    >
      {node.cells.map((cell, i) => (
        <button
          key={i}
          type="button"
          aria-pressed={cell.pressed}
          aria-label={cell.label}
          className={styles.cell}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
            beginPointerTransaction();
            drag.current = { turnsOn: !cell.pressed };
            sendTo(cell, !cell.pressed);
            const end = () => {
              drag.current = undefined;
              window.removeEventListener("pointerup", end);
              window.removeEventListener("pointercancel", end);
            };
            window.addEventListener("pointerup", end);
            window.addEventListener("pointercancel", end);
          }}
          onPointerEnter={(e) => {
            if (e.buttons === 1 && drag.current !== undefined) sendTo(cell, drag.current.turnsOn);
          }}
          onClick={(e) => {
            if (isKeyboardActivation(e)) sendTo(cell, !cell.pressed);
          }}
        />
      ))}
    </div>
  );
};
