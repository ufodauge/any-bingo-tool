import { createActiveToolAtom } from "../core/tool/activeTool";
import { LEGACY_OPERATION_MODE_KEY } from "../plugins/fill";

/**
 * 旧キーの値から toolId への読み替え。`{mode:"default"}` は fill.cycle、`{mode:"paint"}` は fill.paint。
 * ペイントの色は fill プラグインの設定 (fill:paint-color) が同じ旧キーから読む
 */
export const toolIdFromLegacy = (raw: string | null): string | undefined => {
  if (raw === null) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value === "object" && value !== null && "mode" in value) {
      if (value.mode === "default") return "fill.cycle";
      if (value.mode === "paint") return "fill.paint";
    }
  } catch {
    // 壊れた値は無かったものとして扱う
  }
  return undefined;
};

export const activeToolAtom = createActiveToolAtom({
  key: "board:active-tool",
  backend: typeof window === "undefined" ? undefined : window.localStorage,
  readLegacy: (read) => toolIdFromLegacy(read(LEGACY_OPERATION_MODE_KEY)),
});
