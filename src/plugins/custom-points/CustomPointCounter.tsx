import { CUSTOM_POINTS_COUNT_MAX } from "@any-bingo/contract/limits.ts";
import { useAtom } from "jotai";
import { Minus, Plus, RefreshCw } from "lucide-react";
import { memo } from "react";

import type { Plugin } from "#/core/plugin/definePlugin.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { customPointsMessages } from "#/messages/plugins/custom-points.ts";
import { pointAt, updatePointAt } from "#/plugins/custom-points/points.ts";

import styles from "#/plugins/custom-points/CustomPointCounter.module.css";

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
    <div className={styles.counter} role="group" aria-label={customPointsMessages.group}>
      <IconButton
        Icon={Minus}
        label={customPointsMessages.decrease}
        onClick={() => update((v) => v - 1)}
      />
      <output className={styles.point}>{point}</output>
      <IconButton
        Icon={Plus}
        label={customPointsMessages.increase}
        onClick={() => update((v) => v + 1)}
      />
      <IconButton
        Icon={RefreshCw}
        label={customPointsMessages.reset}
        onClick={() => update(() => 0)}
      />
    </div>
  );
});
