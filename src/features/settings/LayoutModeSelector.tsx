import { useAtom, useAtomValue, useSetAtom } from "jotai";
import type { ReactNode } from "react";

import { enabledPluginsAtom } from "#/app/pluginAtoms.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "#/core/state/limits.ts";
import { Dices, Grid3x3, LayoutDashboard, LayoutGrid, Shapes, type LucideIcon } from "lucide-react";
import { layoutRandomRectsDef } from "#/plugins/layout-random-rects/def.ts";
import { layoutShapeDef } from "#/plugins/layout-shape/def.ts";
import {
  clampShapeSize,
  fullShape,
  resizeShape,
  type ShapeState,
} from "#/plugins/layout-shape/shape.ts";
import { ShapeGrid } from "#/features/settings/ShapeGrid.tsx";
import { layoutModeAtom, setShapeAtom, type LayoutMode } from "#/features/store/layoutMode.ts";
import { FilledIcon } from "#/features/common/FilledIcon.tsx";

const MODES: readonly { mode: LayoutMode; label: string; Icon: LucideIcon; pluginId?: string }[] = [
  { mode: "normal", label: "通常", Icon: LayoutGrid },
  {
    mode: "random-square",
    label: "大きさがランダム (正方形のみ)",
    Icon: Dices,
    pluginId: layoutRandomRectsDef.id,
  },
  {
    mode: "random",
    label: "大きさがランダム (形も自由)",
    Icon: LayoutDashboard,
    pluginId: layoutRandomRectsDef.id,
  },
  { mode: "shape", label: "自由な形", Icon: Shapes, pluginId: layoutShapeDef.id },
];

const sizes = Array.from(
  { length: SHAPE_SIZE_MAX - SHAPE_SIZE_MIN + 1 },
  (_, i) => SHAPE_SIZE_MIN + i,
);

const SHAPE_TAG = layoutShapeDef.tag!;

type ShapeSizeSelectProps = {
  label: string;
  value: number;
  onChange: (size: number) => void;
};

const ShapeSizeSelect = ({ label, value, onChange }: ShapeSizeSelectProps) => (
  <span className="tooltip" data-tip={label}>
    <select
      className="select select-sm w-auto"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(clampShapeSize(Number(e.currentTarget.value)))}
    >
      {sizes.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </select>
  </span>
);

const ShapeSettings = (): ReactNode => {
  const status = useAtomValue(gameStatusAtom);
  const shape =
    (status.sections[SHAPE_TAG] as ShapeState | undefined) ?? layoutShapeDef.state!.empty();
  const setShape = useSetAtom(setShapeAtom);
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-2">
        <ShapeSizeSelect
          label="幅"
          value={shape.width}
          onChange={(width) => setShape(resizeShape(shape, width, shape.height))}
        />
        <span>x</span>
        <ShapeSizeSelect
          label="高さ"
          value={shape.height}
          onChange={(height) => setShape(resizeShape(shape, shape.width, height))}
        />
        <span className="tooltip" data-tip="全マスを有効に戻す">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-circle"
            aria-label="全マスを有効に戻す"
            onClick={() => setShape(fullShape(shape.width, shape.height))}
          >
            <FilledIcon size={5} Icon={Grid3x3} />
          </button>
        </span>
      </div>
      <ShapeGrid shape={shape} />
    </div>
  );
};

export const LayoutModeSelector = (): ReactNode => {
  const [mode, setMode] = useAtom(layoutModeAtom);
  const enabledIds = new Set(useAtomValue(enabledPluginsAtom).map((p) => p.id));
  const modes = MODES.filter(({ pluginId }) => pluginId === undefined || enabledIds.has(pluginId));
  return (
    <div className="grid gap-2">
      <div className="join" role="radiogroup" aria-label="マスの配置">
        {modes.map(({ mode: value, label, Icon }) => (
          <span key={value} className="tooltip" data-tip={label}>
            <label
              className={`btn btn-sm join-item ${mode === value ? "btn-primary" : "btn-ghost"}`}
            >
              <input
                type="radio"
                name="layoutMode"
                className="hidden"
                aria-label={label}
                checked={mode === value}
                onChange={() => setMode(value)}
              />
              <FilledIcon size={5} Icon={Icon} />
            </label>
          </span>
        ))}
      </div>
      {mode === "shape" && <ShapeSettings />}
    </div>
  );
};
