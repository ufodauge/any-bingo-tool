import type { ToolSelection } from "@any-bingo/engine/tools.ts";
import { atomWithStorage } from "jotai/utils";

import { createJsonStorage, type StringBackend } from "#/core/util/storage.ts";

export type ActiveToolOptions = {
  key: string;
  backend: StringBackend | undefined;
};

const isOptionalString = (value: unknown): value is string | undefined =>
  value === undefined || typeof value === "string";

export const toolSelectionOf = (json: unknown): ToolSelection | undefined => {
  if (typeof json !== "object" || json === null) return undefined;
  const { toolId, ruleId } = json as Record<string, unknown>;
  return typeof toolId === "string" && isOptionalString(ruleId) ? { toolId, ruleId } : undefined;
};

export const createActiveToolAtom = ({ key, backend }: ActiveToolOptions) =>
  atomWithStorage<ToolSelection | undefined>(
    key,
    undefined,
    createJsonStorage<ToolSelection | undefined>(backend, toolSelectionOf),
    {
      getOnInit: true,
    },
  );
