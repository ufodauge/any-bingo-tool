import { clamp } from "@any-bingo/contract/util/number.ts";
import { atom, useAtom, useAtomValue, useStore } from "jotai";
import { Brush, Hash, Layers, Move, PaintBucket, Shuffle, Square } from "lucide-react";
import type { ReactNode } from "react";

import { CellMenuSection } from "#/core/board/CellMenuSection.tsx";
import type { CellMenuProps } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";
import type { IconComponent } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { Swatch } from "#/core/ui/Swatch.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { fillActionsMessages } from "#/messages/plugins/fill-actions.ts";
import {
  computeTargets,
  targetCandidates,
  type CellTarget,
} from "#/plugins/fill-actions/cellActions.ts";
import { fillPlugin, paintTiles, withUnpainted } from "#/plugins/fill/index.ts";

import styles from "#/plugins/fill-actions/FillMenuSection.module.css";

type MenuPrefs = { target: CellTarget; overwrite: boolean; color: number; count: number };

const lastUsedMenuPrefsAtom = atom<MenuPrefs>({
  target: "self",
  overwrite: false,
  color: 1,
  count: 1,
});

const TARGETS: { value: CellTarget; label: string; Icon: IconComponent }[] = [
  { value: "self", label: fillActionsMessages.targets.self, Icon: Square },
  { value: "neighbors", label: fillActionsMessages.targets.neighbors, Icon: Move },
  { value: "random", label: fillActionsMessages.targets.random, Icon: Shuffle },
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
    <CellMenuSection label={fillActionsMessages.section} Icon={PaintBucket}>
      <div className={styles.palette}>
        {palette.map((c, i) => (
          <Swatch
            key={`color-${i}`}
            color={c}
            label={i === 0 ? fillActionsMessages.unpainted : fillActionsMessages.swatch(i)}
            selected={color === i}
            onSelect={() => update({ color: i })}
          />
        ))}
      </div>
      <SegmentedControl
        label={fillActionsMessages.targets.label}
        options={TARGETS}
        value={prefs.target}
        onChange={(target) => update({ target })}
      />
      <div className={styles.run}>
        <IconToggle
          Icon={Layers}
          label={fillActionsMessages.overwrite}
          pressed={prefs.overwrite}
          onPressedChange={(overwrite) => update({ overwrite })}
        />
        {prefs.target === "random" && (
          <IconField Icon={Hash} label={fillActionsMessages.count}>
            <TextInput
              type="number"
              inputMode="numeric"
              aria-label={fillActionsMessages.count}
              className={styles.count}
              min={1}
              max={Math.max(candidateCount, 1)}
              value={count}
              onChange={(e) => {
                const n = e.currentTarget.valueAsNumber;
                update({ count: Number.isNaN(n) ? 1 : Math.trunc(n) });
              }}
            />
          </IconField>
        )}
        <IconButton
          Icon={Brush}
          label={fillActionsMessages.run}
          variant="default"
          disabled={candidateCount === 0}
          onClick={run}
        />
      </div>
    </CellMenuSection>
  );
};
