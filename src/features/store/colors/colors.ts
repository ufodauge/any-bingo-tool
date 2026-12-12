import { atom, useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";

import { codecPluginsAtom } from "#/app/externalPluginAtoms.ts";
import { removePaletteColor } from "#/core/state/transitions.ts";
import { queryParamsAtom } from "#/features/store/queryParams.ts";
import { COLORS_MAX } from "#/features/store/schemas.ts";

type MarkerColorsAction =
  | {
      action: "try-add";
      value: string;
    }
  | {
      action: "try-update";
      index: number;
      value: string;
    }
  | {
      action: "try-remove";
      index: number;
    };

/**
 * @example "#fff"
 * @example "#1a2B3c"
 * @example "#000000"
 */
const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const isHexColor = (value: string) => HEX_COLOR.test(value.trim());

const isIndexOf = (items: readonly unknown[], index: number) => 0 <= index && index < items.length;

const markerColorsAtom = atom(
  (get) => get(queryParamsAtom).core.palette,
  (get, set, value: string[]) => {
    const status = structuredClone(get(queryParamsAtom));
    status.core.palette = value;
    set(queryParamsAtom, status);
  },
);

export const useMarkerColorsValue = () => useAtomValue(markerColorsAtom);

export const useSetMarkerColors = () =>
  useAtomCallback(
    useCallback((get, set, action: MarkerColorsAction): boolean => {
      const current = get(markerColorsAtom);

      switch (action.action) {
        case "try-add": {
          if (current.length >= COLORS_MAX || !isHexColor(action.value)) {
            return false;
          }
          set(markerColorsAtom, [...current, action.value.trim()]);
          return true;
        }
        case "try-remove": {
          if (!isIndexOf(current, action.index)) {
            return false;
          }
          set(
            queryParamsAtom,
            removePaletteColor(get(queryParamsAtom), action.index, get(codecPluginsAtom)),
          );
          return true;
        }
        case "try-update": {
          if (!isIndexOf(current, action.index) || !isHexColor(action.value)) {
            return false;
          }
          set(markerColorsAtom, current.toSpliced(action.index, 1, action.value.trim()));
          return true;
        }
        default:
          return action satisfies never;
      }
    }, []),
  );
