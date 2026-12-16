import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "@any-bingo/contract/limits.ts";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  Dices,
  Grid3x3,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  MoveHorizontal,
  MoveVertical,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { enabledPluginsAtom } from "#/app/pluginAtoms.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { Select } from "#/core/ui/Select.tsx";
import { ShapeGrid } from "#/features/settings/ShapeGrid.tsx";
import { layoutModeAtom, setShapeAtom, type LayoutMode } from "#/features/store/layoutMode.ts";
import { settingsMessages } from "#/messages/settings.ts";
import { layoutRandomRectsDef } from "#/plugins/layout-random-rects/def.ts";
import { layoutShapeDef } from "#/plugins/layout-shape/def.ts";
import {
  clampShapeSize,
  fullShape,
  resizeShape,
  type ShapeState,
} from "#/plugins/layout-shape/shape.ts";

import styles from "#/features/settings/LayoutModeSelector.module.css";

const MODES: readonly { mode: LayoutMode; label: string; Icon: LucideIcon; pluginId?: string }[] = [
  { mode: "normal", label: settingsMessages.layoutMode.normal, Icon: LayoutGrid },
  {
    mode: "random-square",
    label: settingsMessages.layoutMode.randomSquare,
    Icon: Dices,
    pluginId: layoutRandomRectsDef.id,
  },
  {
    mode: "random",
    label: settingsMessages.layoutMode.random,
    Icon: LayoutDashboard,
    pluginId: layoutRandomRectsDef.id,
  },
  {
    mode: "shape",
    label: settingsMessages.layoutMode.shape,
    Icon: Shapes,
    pluginId: layoutShapeDef.id,
  },
];

const sizes = Array.from(
  { length: SHAPE_SIZE_MAX - SHAPE_SIZE_MIN + 1 },
  (_, i) => SHAPE_SIZE_MIN + i,
);

const SHAPE_TAG = layoutShapeDef.tag!;

type ShapeSizeSelectProps = {
  Icon: LucideIcon;
  label: string;
  value: number;
  onChange: (size: number) => void;
};

const ShapeSizeSelect = ({ Icon, label, value, onChange }: ShapeSizeSelectProps) => (
  <IconField Icon={Icon} label={label}>
    <Select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(clampShapeSize(Number(e.currentTarget.value)))}
    >
      {sizes.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </Select>
  </IconField>
);

const ShapeSettings = (): ReactNode => {
  const status = useAtomValue(gameStatusAtom);
  const shape =
    (status.sections[SHAPE_TAG] as ShapeState | undefined) ?? layoutShapeDef.state!.empty();
  const setShape = useSetAtom(setShapeAtom);
  return (
    <div className={styles.shape}>
      <div className={styles.size}>
        <ShapeSizeSelect
          Icon={MoveHorizontal}
          label={settingsMessages.layoutMode.width}
          value={shape.width}
          onChange={(width) => setShape(resizeShape(shape, width, shape.height))}
        />
        <ShapeSizeSelect
          Icon={MoveVertical}
          label={settingsMessages.layoutMode.height}
          value={shape.height}
          onChange={(height) => setShape(resizeShape(shape, shape.width, height))}
        />
        <IconButton
          Icon={Grid3x3}
          label={settingsMessages.layoutMode.resetShape}
          onClick={() => setShape(fullShape(shape.width, shape.height))}
        />
      </div>
      <ShapeGrid shape={shape} />
    </div>
  );
};

export const LayoutModeSelector = (): ReactNode => {
  const [mode, setMode] = useAtom(layoutModeAtom);
  const enabledIds = new Set(useAtomValue(enabledPluginsAtom).map((p) => p.id));
  const modes = MODES.filter(({ pluginId }) => pluginId === undefined || enabledIds.has(pluginId));
  const options = modes.map(({ mode: value, label, Icon }) => ({ value, label, Icon }));
  return (
    <>
      <IconField Icon={LayoutTemplate} label={settingsMessages.layoutMode.label}>
        <SegmentedControl
          label={settingsMessages.layoutMode.label}
          options={options}
          value={mode}
          onChange={setMode}
        />
      </IconField>
      {mode === "shape" && <ShapeSettings />}
    </>
  );
};
