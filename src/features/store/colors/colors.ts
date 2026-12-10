import { atom, useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";

import { codecPlugins } from "../../../app/codecRegistry";
import { removePaletteColor } from "../../../core/state/transitions";
import { queryParamsAtom } from "../queryParams";
import { COLORS_MAX } from "../schemas";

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

const COLOR_REGEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export const markerColorsAtom = atom(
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
    useCallback((get, set, action: MarkerColorsAction) => {
      const current = get(markerColorsAtom);

      if (action.action === "try-add") {
        if (current.length < COLORS_MAX && COLOR_REGEX.test(action.value.trim())) {
          set(markerColorsAtom, [...current, action.value.trim()]);
          return true;
        }
        console.error(current.length < COLORS_MAX);
        return false;
      } else if (action.action === "try-remove") {
        if (0 <= action.index && action.index < current.length) {
          // 消した色を使う状態 (塗りなど) は、パレット番号を持つもの全てに remapPalette を掛けて
          // 未塗りに戻し、後ろの色の番号を 1 つ詰める (1 回の書き込みで)
          set(
            queryParamsAtom,
            removePaletteColor(get(queryParamsAtom), action.index, codecPlugins),
          );
          return true;
        }
        return false;
      } else if (action.action === "try-update") {
        if (
          0 <= action.index &&
          action.index < current.length &&
          COLOR_REGEX.test(action.value.trim())
        ) {
          set(markerColorsAtom, current.toSpliced(action.index, 1, action.value.trim()));
          return true;
        }
        return false;
      }
    }, []),
  );
