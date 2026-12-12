import { createActiveToolAtom } from "#/core/tool/activeTool.ts";
import { LEGACY_OPERATION_MODE_KEY } from "#/plugins/fill/index.tsx";

const TOOL_ID_BY_LEGACY_MODE: Readonly<Record<string, string>> = {
  default: "fill.cycle",
  paint: "fill.paint",
};

const parseJsonOrUndefined = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const legacyModeOf = (value: unknown): string | undefined =>
  typeof value === "object" && value !== null && "mode" in value && typeof value.mode === "string"
    ? value.mode
    : undefined;

/**
 * @example toolIdFromLegacy('{"mode":"default"}') // => "fill.cycle"
 * @example toolIdFromLegacy('{"mode":"paint","currentColorIndex":2}') // => "fill.paint"
 * @example toolIdFromLegacy('{"mode":"wall"}') // => undefined
 */
const toolIdFromLegacy = (raw: string | null): string | undefined => {
  if (raw === null) {
    return undefined;
  }

  const mode = legacyModeOf(parseJsonOrUndefined(raw));
  return mode === undefined || !Object.hasOwn(TOOL_ID_BY_LEGACY_MODE, mode)
    ? undefined
    : TOOL_ID_BY_LEGACY_MODE[mode];
};

export const activeToolAtom = createActiveToolAtom({
  key: "board:active-tool",
  backend: typeof window === "undefined" ? undefined : window.localStorage,
  readLegacy: (read) => toolIdFromLegacy(read(LEGACY_OPERATION_MODE_KEY)),
});
