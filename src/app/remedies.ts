import type { Remedy } from "@any-bingo/engine/conditions.ts";
import { atom, type Getter, type Setter } from "jotai";

import { registryAtom } from "#/app/registry.ts";
import { editStatusAtom } from "#/app/status.ts";
import {
  withBoardCount,
  withBoardSize,
  withDefaultLayout,
  withEmptyContents,
  withSeedScope,
} from "#/app/statusEdits.ts";
import { runInTransaction } from "#/core/state/queryParams.ts";
import { teamsCountAtom } from "#/features/store/teamMembers.ts";

const applyRemedy = (get: Getter, set: Setter, remedy: Remedy): void => {
  const registry = get(registryAtom);
  switch (remedy.kind) {
    case "set-board-count":
      return set(editStatusAtom, (status) => withBoardCount(status, remedy.count));
    case "set-board-size":
      return set(editStatusAtom, (status) => withBoardSize(status, remedy.size, registry));
    case "set-team-count":
      return set(teamsCountAtom, remedy.count);
    case "use-default-layout":
      return set(editStatusAtom, (status) => withDefaultLayout(status, registry));
    case "use-empty-contents":
      return set(editStatusAtom, (status) => withEmptyContents(status));
    case "use-per-board-seed":
      return set(editStatusAtom, (status) => withSeedScope(status, "per-board", registry));
  }
};

export const applyRemediesAtom = atom(null, (get, set, remedies: readonly Remedy[]): void => {
  runInTransaction(() => {
    for (const remedy of remedies) applyRemedy(get, set, remedy);
  });
});
