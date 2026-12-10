import { useAtom } from "jotai";
import { memo } from "react";

import type { Plugin } from "../../core/plugin/definePlugin";
import { CUSTOM_POINTS_COUNT_MAX } from "../../core/state/limits";
import { Minus, Plus, RefreshCw } from "lucide-react";
import { pointAt, updatePointAt } from "./points";

type Props = {
  teamIndex: number;
  plugin: Plugin<number[]>;
};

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
        <button
          type="button"
          className="btn join-item btn-primary btn-xs"
          aria-label="得点を1減らす"
          onClick={() => update((v) => v - 1)}
        >
          <span className="size-4 fill-current">
            <Minus className="size-full" />
          </span>
        </button>
        <output className="join-item border-base-300 bg-base-100 grid min-w-10 place-items-center px-2 text-sm font-bold tabular-nums">
          {point}
        </output>
        <button
          type="button"
          className="btn join-item btn-primary btn-xs"
          aria-label="得点を1増やす"
          onClick={() => update((v) => v + 1)}
        >
          <span className="size-4 fill-current">
            <Plus className="size-full" />
          </span>
        </button>
      </div>
      <div>
        <button
          type="button"
          className="btn btn-primary btn-xs"
          aria-label="得点をリセットする"
          onClick={() => update(() => 0)}
        >
          <span className="size-4 fill-current">
            <RefreshCw className="size-full" />
          </span>
        </button>
      </div>
    </>
  );
});
