import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { Requirement } from "@any-bingo/engine/requirements.ts";
import { atom } from "jotai";

import { applyRemediesAtom } from "#/app/remedies.ts";
import { setPluginsEnabledAtom } from "#/app/scope.ts";
import { runInTransaction } from "#/core/state/queryParams.ts";

const switchablePluginsOf = (plugins: readonly AnyPluginDefinition[]): string[] =>
  plugins.filter((plugin) => plugin.slot === undefined).map(({ id }) => id);

export const applyRequirementAtom = atom(
  null,
  (
    _get,
    set,
    { plugin, requirement }: { plugin: AnyPluginDefinition; requirement: Requirement },
  ): void => {
    runInTransaction(() => {
      set(setPluginsEnabledAtom, {
        ids: switchablePluginsOf([plugin, ...requirement.plugins]),
        enabled: true,
      });
      set(
        applyRemediesAtom,
        requirement.fixes.map(({ remedy }) => remedy),
      );
    });
  },
);

export const disablePluginsAtom = atom(
  null,
  (_get, set, plugins: readonly AnyPluginDefinition[]): void => {
    set(setPluginsEnabledAtom, { ids: switchablePluginsOf(plugins), enabled: false });
  },
);
