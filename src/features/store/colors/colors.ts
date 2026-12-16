import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { NO_TEAM, type TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import type { PaletteEntry } from "@any-bingo/engine/status.ts";
import { atom, useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";

import { registryAtom } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { withoutPaletteColor } from "#/app/statusEdits.ts";

type MarkerColorsAction =
  | { action: "try-add"; value: string }
  | { action: "try-update"; index: number; value: string }
  | { action: "try-set-owner"; index: number; owner: TeamNumber }
  | { action: "try-remove"; index: number };

/**
 * @example "#fff"
 * @example "#1a2B3c"
 * @example "#000000"
 */
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const isHexColor = (value: string) => HEX_COLOR.test(value.trim());

const isIndexOf = (items: readonly unknown[], index: number) => 0 <= index && index < items.length;

const paletteEntriesAtom = atom(
  (get) => get(gameStatusAtom).core.palette,
  (get, set, palette: PaletteEntry[]) => {
    const status = get(gameStatusAtom);
    set(gameStatusAtom, { ...status, core: { ...status.core, palette } });
  },
);

export const usePaletteEntries = () => useAtomValue(paletteEntriesAtom);

export const useSetMarkerColors = () =>
  useAtomCallback(
    useCallback((get, set, action: MarkerColorsAction): boolean => {
      const current = get(paletteEntriesAtom);

      switch (action.action) {
        case "try-add": {
          if (current.length >= COLORS_MAX || !isHexColor(action.value)) {
            return false;
          }
          set(paletteEntriesAtom, [...current, { color: action.value.trim(), owner: NO_TEAM }]);
          return true;
        }
        case "try-remove": {
          if (!isIndexOf(current, action.index)) {
            return false;
          }
          set(
            gameStatusAtom,
            withoutPaletteColor(get(gameStatusAtom), action.index, get(registryAtom)),
          );
          return true;
        }
        case "try-update": {
          const entry = current[action.index];
          if (entry === undefined || !isHexColor(action.value)) {
            return false;
          }
          set(
            paletteEntriesAtom,
            current.toSpliced(action.index, 1, { ...entry, color: action.value.trim() }),
          );
          return true;
        }
        case "try-set-owner": {
          const entry = current[action.index];
          if (entry === undefined) {
            return false;
          }
          set(
            paletteEntriesAtom,
            current.toSpliced(action.index, 1, { ...entry, owner: action.owner }),
          );
          return true;
        }
        default:
          return action satisfies never;
      }
    }, []),
  );
