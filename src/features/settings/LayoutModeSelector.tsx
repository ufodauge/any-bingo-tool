import { useAtom, useAtomValue, useSetAtom } from "jotai";
import type { ReactNode } from "react";

import { gameStatusAtom } from "../../core/state/gameStatus";
import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "../../core/state/limits";
import { Dices, Grid3x3, LayoutDashboard, LayoutGrid, Shapes, type LucideIcon } from "lucide-react";
import { layoutShapeDef } from "../../plugins/layout-shape/def";
import {
  clampShapeSize,
  fullShape,
  resizeShape,
  type ShapeState,
} from "../../plugins/layout-shape/shape";
import { ShapeGrid } from "./ShapeGrid";
import { layoutModeAtom, setShapeAtom, type LayoutMode } from "../store/layoutMode";

const MODES: readonly { mode: LayoutMode; label: string; Icon: LucideIcon }[] = [
  { mode: "normal", label: "通常", Icon: LayoutGrid },
  { mode: "random-square", label: "大きさがランダム (正方形のみ)", Icon: Dices },
  { mode: "random", label: "大きさがランダム (形も自由)", Icon: LayoutDashboard },
  { mode: "shape", label: "自由な形", Icon: Shapes },
];

const sizes = Array.from(
  { length: SHAPE_SIZE_MAX - SHAPE_SIZE_MIN + 1 },
  (_, i) => SHAPE_SIZE_MIN + i,
);

const SHAPE_TAG = layoutShapeDef.tag!;

/** 自由な形のときだけ出す、幅・高さ・全マス有効・外形のグリッド */
const ShapeSettings = (): ReactNode => {
  const status = useAtomValue(gameStatusAtom);
  const shape =
    (status.sections[SHAPE_TAG] as ShapeState | undefined) ?? layoutShapeDef.state!.empty();
  const setShape = useSetAtom(setShapeAtom);
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-2">
        <span className="tooltip" data-tip="幅">
          <select
            className="select select-sm w-auto"
            aria-label="幅"
            value={shape.width}
            onChange={(e) =>
              setShape(
                resizeShape(shape, clampShapeSize(Number(e.currentTarget.value)), shape.height),
              )
            }
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </span>
        <span>x</span>
        <span className="tooltip" data-tip="高さ">
          <select
            className="select select-sm w-auto"
            aria-label="高さ"
            value={shape.height}
            onChange={(e) =>
              setShape(
                resizeShape(shape, shape.width, clampShapeSize(Number(e.currentTarget.value))),
              )
            }
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </span>
        <span className="tooltip" data-tip="全マスを有効に戻す">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-circle"
            aria-label="全マスを有効に戻す"
            onClick={() => setShape(fullShape(shape.width, shape.height))}
          >
            <span className="size-5 fill-current">
              <Grid3x3 className="size-full" />
            </span>
          </button>
        </span>
      </div>
      <ShapeGrid shape={shape} />
    </div>
  );
};

/** 「マスの配置」の選択。アイコン + ツールチップのラジオ。自由な形を選ぶと幅・高さなどの設定が続く */
export const LayoutModeSelector = (): ReactNode => {
  const [mode, setMode] = useAtom(layoutModeAtom);
  return (
    <div className="grid gap-2">
      <div className="join" role="radiogroup" aria-label="マスの配置">
        {MODES.map(({ mode: value, label, Icon }) => (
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
              <span className="size-5 fill-current">
                <Icon className="size-full" />
              </span>
            </label>
          </span>
        ))}
      </div>
      {mode === "shape" && <ShapeSettings />}
    </div>
  );
};
