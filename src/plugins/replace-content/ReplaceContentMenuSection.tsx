import { useAtomValue, useStore } from "jotai";
import { Search, Undo2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useIconItemsAtom } from "#/core/plugin/context.tsx";
import type { CellMenuProps, Plugin } from "#/core/plugin/definePlugin.ts";
import type { KeyedRows } from "#/core/state/keyed.ts";
import { setAt, updateKeyedRow } from "#/core/state/keyedWrite.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";
import { REPLACE_CONTENT_VALUE_MAX } from "#/plugins/replace-content/def.ts";
import { iconNameOf, matchingIcons } from "#/plugins/replace-content/filter.ts";

type Props = CellMenuProps & { plugin: Plugin<KeyedRows> };

export const ReplaceContentMenuSection = ({ plugin, boardIndex, tile }: Props): ReactNode => {
  const store = useStore();
  const items = useAtomValue(useIconItemsAtom());
  const row = useKeyedRow(plugin, boardIndex);
  const [query, setQuery] = useState("");

  const value = row[tile.key] ?? 0;
  const replacement = value === 0 ? undefined : items[value - 1];
  const choose = (next: number): void =>
    updateKeyedRow(store, plugin, boardIndex, (current) =>
      setAt(current, [tile.key], next, REPLACE_CONTENT_VALUE_MAX),
    );

  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-bold">中身</h3>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <span className="bg-base-200 grid size-8 place-items-center overflow-hidden rounded-md">
          {replacement && (
            <img
              draggable={false}
              src={replacement.url}
              alt={iconNameOf(replacement)}
              className="size-full object-scale-down"
            />
          )}
        </span>
        <label className="input input-sm grid w-full grid-cols-[auto_1fr] items-center gap-1">
          <Search className="size-4 opacity-60" />
          <input
            type="search"
            aria-label="絞り込み"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <span className="tooltip" data-tip="差し替えを外す">
          <button
            type="button"
            aria-label="差し替えを外す"
            className="btn btn-circle btn-sm"
            disabled={value === 0}
            onClick={() => choose(0)}
          >
            <Undo2 className="size-5" />
          </button>
        </span>
      </div>
      <div className="grid max-h-40 grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1 overflow-y-auto">
        {matchingIcons(items, query).map(({ index, item }) => (
          <button
            type="button"
            key={item.id}
            aria-label={iconNameOf(item)}
            title={iconNameOf(item)}
            className={`grid size-10 cursor-pointer place-items-center rounded-md p-0.5 ${
              index + 1 === value ? "ring-primary ring-2" : "hover:bg-base-200"
            }`}
            onClick={() => choose(index + 1)}
          >
            <img draggable={false} src={item.url} alt="" className="size-full object-scale-down" />
          </button>
        ))}
      </div>
    </div>
  );
};
