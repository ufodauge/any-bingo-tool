import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { IconsQuery } from "@any-bingo/contract/ports/icons.ts";
import { jsonEqual } from "@any-bingo/contract/util/equal.ts";
import { boardsQueryOf, computeBoardLayouts, contentSlotsOf } from "@any-bingo/engine/boards.ts";
import {
  chosenLayoutOf,
  isChosenOn,
  resolveEnabled,
  type PluginOverrides,
} from "@any-bingo/engine/enabling.ts";
import type { EngineScope, EnabledResolution } from "@any-bingo/engine/scope.ts";
import type { EngineSnapshot } from "@any-bingo/engine/snapshot.ts";
import { deriveBoardSeeds } from "@any-bingo/engine/status.ts";
import { teamsQueryOf } from "@any-bingo/engine/teams.ts";
import { collectTools } from "@any-bingo/engine/tools.ts";
import { atom } from "jotai";
import { atomWithStorage, selectAtom } from "jotai/utils";

import { localStatesAtom } from "#/app/localState.ts";
import { registryAtom } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { iconResourceItemsAtom } from "#/features/store/iconResource.ts";
import { teamsCountAtom } from "#/features/store/teamMembers.ts";

const pluginOverridesAtom = atomWithStorage<PluginOverrides>("plugins:overrides", {}, undefined, {
  getOnInit: true,
});

const layoutInputAtom = selectAtom(
  gameStatusAtom,
  ({ core, sections }) => ({
    layoutTag: core.layoutTag,
    options: sections[core.layoutTag],
    size: core.boardSize,
    perBoardSeed: core.seedScope === "per-board",
    contents: core.contents,
    seeds: deriveBoardSeeds(core),
  }),
  jsonEqual,
);

export const boardLayoutsAtom = atom((get) => {
  const { layoutTag, options, ...input } = get(layoutInputAtom);
  const plugin = chosenLayoutOf(get(registryAtom), layoutTag);
  const layout = plugin.layout!;
  const layoutInput = { layout, options: options ?? plugin.state?.empty(), ...input };
  const layouts = computeBoardLayouts(layoutInput);
  return { query: boardsQueryOf(layoutInput, layouts), contentSlots: contentSlotsOf(layouts) };
});

export const boardsQueryAtom = atom((get) => get(boardLayoutsAtom).query);

const teamsInputAtom = atom((get) => ({
  count: get(teamsCountAtom),
  palette: get(gameStatusAtom).core.palette,
}));

export const teamsQueryAtom = selectAtom(
  teamsInputAtom,
  ({ count, palette }) => teamsQueryOf(count, palette),
  jsonEqual,
);

const iconsQueryAtom = atom((get): IconsQuery => ({
  items: get(iconResourceItemsAtom).map((item) => ({ label: item.label ?? item.id })),
}));

const layoutTagAtom = atom((get) => get(gameStatusAtom).core.layoutTag);

const ruleIdAtom = atom((get): PluginId | undefined => {
  const ruleTag = get(gameStatusAtom).core.ruleTag;
  return get(registryAtom).pluginByTag(ruleTag)?.id;
});

export const resolutionAtom = atom((get): EnabledResolution =>
  resolveEnabled({
    registry: get(registryAtom),
    selection: {
      overrides: get(pluginOverridesAtom),
      layoutTag: get(layoutTagAtom),
      ruleId: get(ruleIdAtom),
    },
    facts: { boards: get(boardsQueryAtom), teams: get(teamsQueryAtom) },
  }),
);

const snapshotAtom = atom((get): EngineSnapshot => ({
  sections: get(gameStatusAtom).sections,
  keptTags: get(gameStatusAtom).core.keptTags,
  locals: get(localStatesAtom),
  boards: get(boardsQueryAtom),
  teams: get(teamsQueryAtom),
  icons: get(iconsQueryAtom),
}));

export const engineScopeAtom = atom((get): EngineScope => ({
  snapshot: get(snapshotAtom),
  resolution: get(resolutionAtom),
}));

export const toolEntriesAtom = atom((get) => collectTools(get(resolutionAtom)));

export const setPluginsEnabledAtom = atom(
  null,
  (get, set, { ids, enabled }: { ids: readonly PluginId[]; enabled: boolean }) => {
    set(pluginOverridesAtom, {
      ...get(pluginOverridesAtom),
      ...Object.fromEntries(ids.map((id) => [id, enabled])),
    });
  },
);

export const togglePluginAtom = atom(null, (get, set, id: PluginId) => {
  const plugin = get(registryAtom).pluginById(id);
  if (plugin === undefined) return;
  const overrides = get(pluginOverridesAtom);
  set(pluginOverridesAtom, { ...overrides, [id]: !isChosenOn(plugin, overrides) });
});
