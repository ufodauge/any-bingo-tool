import { useAtomValue, useStore } from "jotai";
import type { ReactNode } from "react";

import { useActiveToolAtom } from "#/core/plugin/context.tsx";
import type { BoardOverlayProps, Plugin } from "#/core/plugin/definePlugin.ts";
import { beginPointerTransaction } from "#/core/state/queryParams.ts";
import { resolveTool } from "#/core/tool/tools.ts";
import { useTools } from "#/core/tool/useTools.ts";
import { editUnit } from "#/plugins/layout-shape/edit.ts";
import type { ShapeState } from "#/plugins/layout-shape/shape.ts";

export const SHAPE_TOOL_ID = "shape.edit";

const releasePointerCaptureIfHeld = (element: Element, pointerId: number): void => {
  if (element.hasPointerCapture(pointerId)) {
    element.releasePointerCapture(pointerId);
  }
};

type Props = BoardOverlayProps & { plugin: Plugin<ShapeState> };

export const ShapeOverlay = ({ plugin, topology, gridProps }: Props): ReactNode => {
  const store = useStore();
  const tools = useTools();
  const toolId = useAtomValue(useActiveToolAtom());
  if (resolveTool(tools, toolId)?.id !== SHAPE_TOOL_ID) {
    return null;
  }

  const { width, height } = topology.lattice;
  const absentUnits = Array.from({ length: width * height }, (_, u) => u).filter(
    (u) => !topology.present[u],
  );
  const cells = absentUnits.map((u) => (
    <div
      key={u}
      data-absent={u}
      className="border-base-content/40 hover:bg-base-content/10 cursor-pointer rounded-md border-2 border-dashed"
      style={{
        gridColumn: (u % width) + 1,
        gridRow: Math.floor(u / width) + 1,
        pointerEvents: "auto",
        touchAction: "none",
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        releasePointerCaptureIfHeld(e.currentTarget, e.pointerId);
        beginPointerTransaction();
        editUnit(store, plugin, u, "down");
      }}
      onPointerEnter={(e) => {
        if (e.buttons === 1) {
          editUnit(store, plugin, u, "drag-enter");
        }
      }}
    />
  ));
  return <div {...gridProps}>{cells}</div>;
};
