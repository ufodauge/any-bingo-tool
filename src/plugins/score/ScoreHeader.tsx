import { useAtom, useAtomValue } from "jotai";
import { SquarePlus, Weight } from "lucide-react";
import { memo, type CSSProperties, type ReactNode } from "react";

import type { BoardSlotProps, Plugin } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { scoreMessages } from "#/messages/plugins/score.ts";
import { fillPlugin, withUnpainted } from "#/plugins/fill/index.ts";
import { layoutRandomRectsPlugin } from "#/plugins/layout-random-rects/index.tsx";
import { countColors } from "#/plugins/score/countColors.ts";
import type { PointsCalculateMode } from "#/plugins/score/def.ts";

import styles from "#/plugins/score/ScoreHeader.module.css";

type Props = BoardSlotProps & { plugin: Plugin<PointsCalculateMode> };

const useIsVariableLayout = (): boolean =>
  useAtomValue(gameStatusAtom).core.layoutTag === layoutRandomRectsPlugin.tag;

const PointsCalculateModeToggle = ({ plugin }: { plugin: Plugin<PointsCalculateMode> }) => {
  const [mode, setMode] = useAtom(plugin.stateAtom);
  const bySize = mode === "size";

  return (
    <IconButton
      Icon={bySize ? Weight : SquarePlus}
      label={bySize ? scoreMessages.countByArea : scoreMessages.countByTiles}
      onClick={() => setMode(bySize ? "count" : "size")}
    />
  );
};

const ColorCounter = memo(function ColorCounter({ boardIndex, topology, plugin }: Props) {
  const palette = withUnpainted(useAtomValue(paletteAtom));
  const mode = useAtomValue(plugin.stateAtom);
  const row = useKeyedRow(fillPlugin, boardIndex);
  const totals = countColors(topology.tiles, row, palette.length - 1, mode);

  return (
    <div className={styles.counter}>
      {palette.map((color, i) => (
        <div className={styles.entry} key={`point-${i}`}>
          <span className={styles.total}>{totals[i]}</span>
          <span className={styles.mark} style={{ "--mark": color } as CSSProperties} />
        </div>
      ))}
    </div>
  );
});

export const ScoreHeader = (props: Props): ReactNode => {
  const isVariableLayout = useIsVariableLayout();

  return (
    <>
      {isVariableLayout && <PointsCalculateModeToggle plugin={props.plugin} />}
      <ColorCounter {...props} />
    </>
  );
};
