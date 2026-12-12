import { atom, useAtom, useAtomValue, useStore } from "jotai";
import { Move, PaintBucket, Shuffle, Square } from "lucide-react";
import type { ReactNode } from "react";

import { CellMenuSection } from "#/core/board/CellMenuSection.tsx";
import type { CellMenuProps } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";
import { clamp } from "#/core/util/number.ts";
import { Button } from "#/core/ui/Button.tsx";
import type { IconComponent } from "#/core/ui/Icon.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { Swatch } from "#/core/ui/Swatch.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { Toggle } from "#/core/ui/Toggle.tsx";
import styles from "#/plugins/fill-actions/FillMenuSection.module.css";
import { fillPlugin, paintTiles, withUnpainted } from "#/plugins/fill/index.tsx";
import {
  computeTargets,
  targetCandidates,
  type CellTarget,
} from "#/plugins/fill-actions/cellActions.ts";

type MenuPrefs = { target: CellTarget; overwrite: boolean; color: number; count: number };

const lastUsedMenuPrefsAtom = atom<MenuPrefs>({
  target: "self",
  overwrite: false,
  color: 1,
  count: 1,
});

const TARGETS: { value: CellTarget; label: string; Icon: IconComponent }[] = [
  { value: "self", label: "このマスのみ", Icon: Square },
  { value: "neighbors", label: "上下左右のマス", Icon: Move },
  { value: "random", label: "ランダムに選んだマス", Icon: Shuffle },
];

export const FillMenuSection = ({
  boardIndex,
  topology,
  tile,
  close,
}: CellMenuProps): ReactNode => {
  const store = useStore();
  const row = useKeyedRow(fillPlugin, boardIndex);
  const palette = withUnpainted(useAtomValue(paletteAtom));
  const [prefs, setPrefs] = useAtom(lastUsedMenuPrefsAtom);
  const update = (patch: Partial<MenuPrefs>) => setPrefs({ ...prefs, ...patch });

  const color = Math.min(prefs.color, palette.length - 1);
  const params = {
    target: prefs.target,
    overwrite: prefs.overwrite,
    key: tile.key,
    row,
    neighbors: topology.neighbors(tile.key),
    allKeys: topology.tiles.map((t) => t.key),
    color,
  };
  const candidateCount = targetCandidates(params).length;
  const count = clamp(prefs.count, { min: 1, max: Math.max(candidateCount, 1) });

  const run = () => {
    paintTiles(store, boardIndex, computeTargets({ ...params, count }), color);
    close();
  };

  return (
    <CellMenuSection label="塗る" Icon={PaintBucket}>
      <div className={styles.palette}>
        {palette.map((c, i) => (
          <Swatch
            key={`color-${i}`}
            color={c}
            label={i === 0 ? "未塗り" : `${i}`}
            selected={color === i}
            onSelect={() => update({ color: i })}
          />
        ))}
      </div>
      <SegmentedControl
        label="塗るマス"
        options={TARGETS}
        value={prefs.target}
        onChange={(target) => update({ target })}
      />
      <Toggle
        label="塗り済みも塗り替える"
        checked={prefs.overwrite}
        onChange={(overwrite) => update({ overwrite })}
      />
      <div className={styles.run}>
        {prefs.target === "random" && (
          <TextInput
            type="number"
            inputMode="numeric"
            aria-label="マスの数"
            className={styles.count}
            min={1}
            max={Math.max(candidateCount, 1)}
            value={count}
            onChange={(e) => {
              const n = e.currentTarget.valueAsNumber;
              update({ count: Number.isNaN(n) ? 1 : Math.trunc(n) });
            }}
          />
        )}
        <Button disabled={candidateCount === 0} onClick={run}>
          塗る
        </Button>
      </div>
    </CellMenuSection>
  );
};
