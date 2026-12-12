import { useAtomValue, useStore } from "jotai";
import { Dice5, Replace, Search, Undo2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { CellMenuSection } from "#/core/board/CellMenuSection.tsx";
import { useIconItemsAtom } from "#/core/plugin/context.ts";
import type { CellMenuProps, Plugin } from "#/core/plugin/definePlugin.ts";
import type { KeyedRows } from "#/core/state/keyed.ts";
import { setAt, updateKeyedRow } from "#/core/state/keyedWrite.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";
import { Button } from "#/core/ui/Button.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { replaceContentMessages } from "#/messages/plugins/replace-content.ts";
import { REPLACE_CONTENT_VALUE_MAX } from "#/plugins/replace-content/def.ts";
import {
  iconNameOf,
  matchingIcons,
  pickRandomReplacement,
} from "#/plugins/replace-content/filter.ts";

import styles from "#/plugins/replace-content/ReplaceContentMenuSection.module.css";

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

  const matches = matchingIcons(items, query);
  const pickRandom = (): void => {
    const next = pickRandomReplacement(matches, value);
    if (next !== undefined) choose(next);
  };

  return (
    <CellMenuSection label={replaceContentMessages.section} Icon={Replace}>
      <div className={styles.current}>
        <span className={styles.preview}>
          {replacement && (
            <img draggable={false} src={replacement.url} alt={iconNameOf(replacement)} />
          )}
        </span>
        <IconField Icon={Search} label={replaceContentMessages.filter}>
          <TextInput
            type="search"
            aria-label={replaceContentMessages.filter}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </IconField>
        <IconButton
          Icon={Dice5}
          label={replaceContentMessages.random}
          variant="default"
          disabled={matches.length === 0}
          onClick={pickRandom}
        />
        <IconButton
          Icon={Undo2}
          label={replaceContentMessages.clear}
          variant="default"
          disabled={value === 0}
          onClick={() => choose(0)}
        />
      </div>
      <div className={styles.choices}>
        {matches.map(({ index, item }) => (
          <Button
            key={item.id}
            variant="quiet"
            pressed={index + 1 === value}
            aria-label={iconNameOf(item)}
            title={iconNameOf(item)}
            className={styles.choice}
            onClick={() => choose(index + 1)}
          >
            <img draggable={false} src={item.url} alt="" />
          </Button>
        ))}
      </div>
    </CellMenuSection>
  );
};
