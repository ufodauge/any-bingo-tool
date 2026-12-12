import { useAtom } from "jotai";
import { memo, type ReactNode } from "react";

import type { Plugin } from "#/core/plugin/definePlugin.ts";
import { CUSTOM_POINTS_COUNT_MAX } from "#/core/state/limits.ts";
import { Minus, Plus, RefreshCw, type LucideIcon } from "lucide-react";
import { pointAt, updatePointAt } from "#/plugins/custom-points/points.ts";

type Props = {
  teamIndex: number;
  plugin: Plugin<number[]>;
};

type PointButtonProps = {
  Icon: LucideIcon;
  label: string;
  className?: string;
  onClick: () => void;
};

const PointButton = ({ Icon, label, className = "", onClick }: PointButtonProps): ReactNode => (
  <button
    type="button"
    className={`btn btn-primary btn-xs ${className}`}
    aria-label={label}
    onClick={onClick}
  >
    <span className="size-4 fill-current">
      <Icon className="size-full" />
    </span>
  </button>
);

export const CustomPointCounter = memo(function CustomPointCounter({ teamIndex, plugin }: Props) {
  const [points, setPoints] = useAtom(plugin.stateAtom);
  const point = pointAt(points, teamIndex);

  const update = (change: (value: number) => number) => {
    if (teamIndex < 0 || teamIndex >= CUSTOM_POINTS_COUNT_MAX) return;
    setPoints(updatePointAt(points, teamIndex, change));
  };

  return (
    <>
      <div className="join ml-auto" role="group" aria-label="得点" title="得点">
        <PointButton
          Icon={Minus}
          label="得点を1減らす"
          className="join-item"
          onClick={() => update((v) => v - 1)}
        />
        <output className="join-item border-base-300 bg-base-100 grid min-w-10 place-items-center px-2 text-sm font-bold tabular-nums">
          {point}
        </output>
        <PointButton
          Icon={Plus}
          label="得点を1増やす"
          className="join-item"
          onClick={() => update((v) => v + 1)}
        />
      </div>
      <div>
        <PointButton Icon={RefreshCw} label="得点をリセットする" onClick={() => update(() => 0)} />
      </div>
    </>
  );
});
