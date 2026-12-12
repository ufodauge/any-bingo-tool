import { atomWithStorage } from "jotai/utils";

import { createJsonStorage, type StringBackend } from "#/core/util/storage.ts";

export type ActiveToolOptions = {
  key: string;
  backend: StringBackend | undefined;
};

const toolIdOf = (json: unknown): string | undefined =>
  typeof json === "string" ? json : undefined;

export const createActiveToolAtom = ({ key, backend }: ActiveToolOptions) =>
  atomWithStorage<string | undefined>(
    key,
    undefined,
    createJsonStorage<string | undefined>(backend, toolIdOf),
    {
      getOnInit: true,
    },
  );
