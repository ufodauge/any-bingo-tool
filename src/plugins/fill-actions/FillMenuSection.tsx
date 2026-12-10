import { atom, useAtom, useAtomValue, useStore } from "jotai";
import { useId, type ReactNode } from "react";

import type { CellMenuProps } from "../../core/plugin/definePlugin";
import { paletteAtom } from "../../core/state/coreAtoms";
import { useKeyedRow } from "../../core/state/useKeyedRow";
import { fillPlugin, paintTiles, withUnpainted } from "../fill";
import { computeTargets, targetCandidates, type CellTarget } from "./cellActions";

type MenuPrefs = { target: CellTarget; overwrite: boolean; color: number; count: number };

// NOTE: ページを開いている間だけ、最後に使った選択を覚える (全セル共通)
const menuPrefsAtom = atom<MenuPrefs>({ target: "self", overwrite: false, color: 1, count: 1 });

const TARGETS: { value: CellTarget; label: string; tip?: string }[] = [
  { value: "self", label: "このマスのみ" },
  { value: "neighbors", label: "上下左右のマス" },
  { value: "random", label: "ランダムに選んだマス" },
];

const PROPERTIES: { value: boolean; label: string; tip?: string }[] = [
  { value: false, label: "未変更マスのみ塗る" },
  { value: true, label: "変更済みのマスも塗り替える" },
];

const swatchClass = (selected: boolean) =>
  `size-8 shrink-0 cursor-pointer rounded-full border-2 border-base-content/20 ${
    selected ? "ring-primary ring-2 ring-offset-1" : ""
  }`;

type ChoiceProps<T> = {
  name: string;
  options: { value: T; label: string; tip?: string }[];
  value: T;
  onChange: (value: T) => void;
};

const Choice = <T,>({ name, options, value, onChange }: ChoiceProps<T>): ReactNode =>
  options.length === 2 ? (
    <>
      <label className="label">
        <input
          type="checkbox"
          className="toggle"
          defaultChecked={value === options[1].value}
          onChange={(e) => onChange(options[e.currentTarget.checked ? 1 : 0].value)}
        />
        {options[1].label}
      </label>
    </>
  ) : (
    <div className="grid gap-1">
      {options.map((o) => (
        <label
          key={o.label}
          className="tooltip has-checked:btn-primary grid cursor-pointer grid-cols-[auto_1fr] gap-2"
          data-tip={o.tip}
        >
          <input
            type="radio"
            name={name}
            className="radio"
            checked={o.value === value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </div>
  );

/** ⋯ メニューの「塗る」: 自マス・上下左右・ランダムに選んだマスを選んだ色で塗る */
export const FillMenuSection = ({
  boardIndex,
  topology,
  tile,
  close,
}: CellMenuProps): ReactNode => {
  const popoverId = useId();
  const store = useStore();
  const row = useKeyedRow(fillPlugin, boardIndex);
  const palette = withUnpainted(useAtomValue(paletteAtom));
  const [prefs, setPrefs] = useAtom(menuPrefsAtom);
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
  const count = Math.min(Math.max(prefs.count, 1), Math.max(candidateCount, 1));

  const run = () => {
    paintTiles(store, boardIndex, computeTargets({ ...params, count }), color);
    close();
  };

  return (
    <>
      <div className="grid grid-flow-col-dense gap-1">
        {palette.map((c, i) => (
          <button
            type="button"
            key={`color-${i}`}
            className={swatchClass(color === i)}
            style={{ backgroundColor: c }}
            onClick={() => update({ color: i })}
          />
        ))}
      </div>
      <div className="divider my-0" />
      <div className="grid gap-2">
        <h3 className="text-sm font-bold">塗るマス</h3>
        <Choice
          name={`${popoverId}-target`}
          options={TARGETS}
          value={prefs.target}
          onChange={(target) => update({ target })}
        />
      </div>
      <div className="divider my-0" />
      <div className="grid gap-2">
        <h3 className="text-sm font-bold"></h3>
        <Choice
          name={`${popoverId}-property`}
          options={PROPERTIES}
          value={prefs.overwrite}
          onChange={(overwrite) => update({ overwrite })}
        />
      </div>
      <div className="flex items-center gap-2">
        {prefs.target === "random" && (
          <input
            type="number"
            inputMode="numeric"
            className="input input-sm w-16 text-center"
            min={1}
            max={Math.max(candidateCount, 1)}
            value={count}
            onChange={(e) => {
              const n = e.currentTarget.valueAsNumber;
              update({ count: Number.isNaN(n) ? 1 : Math.trunc(n) });
            }}
          />
        )}
        <button
          type="button"
          className="btn btn-sm btn-primary flex-1"
          disabled={candidateCount === 0}
          onClick={run}
        >
          塗る
        </button>
      </div>
    </>
  );
};
