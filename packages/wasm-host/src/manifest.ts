import {
  EXTERNAL_PLUGIN_STATE_MAX,
  EXTERNAL_PLUGIN_TAG_MIN,
  PLUGIN_TAG_MAX,
} from "@any-bingo/contract/limits.ts";
import type { AnyPort } from "@any-bingo/contract/port.ts";
import { WIRE_ENTRIES, WIRE_ENTRY_NUMBERS } from "@any-bingo/contract/wire/entries.ts";
import type { ToolHandle, WireManifest } from "@any-bingo/contract/wire/manifest.ts";

import { WasmPluginError } from "#/errors.ts";

export const ENTRY_OF_TOOL_HANDLE: Readonly<Record<ToolHandle, number>> = {
  options: WIRE_ENTRIES.toolOptions.number,
  click: WIRE_ENTRIES.toolClick.number,
  press: WIRE_ENTRIES.toolPress.number,
  enter: WIRE_ENTRIES.toolEnter.number,
  release: WIRE_ENTRIES.toolRelease.number,
  grabbable: WIRE_ENTRIES.toolGrabbable.number,
};

const duplicatesOf = <T>(values: readonly T[]): T[] =>
  values.filter((value, i) => values.indexOf(value) !== i);

const manifestProblemOf = (
  manifest: WireManifest,
  knownPorts: ReadonlyMap<string, AnyPort>,
): string | undefined => {
  const entries = new Set(manifest.entries);
  const unknownEntry = manifest.entries.find((number) => !WIRE_ENTRY_NUMBERS.includes(number));
  if (unknownEntry !== undefined) return `Unknown entry: ${unknownEntry}`;
  if (duplicatesOf(manifest.entries).length > 0) return "Duplicated entries";
  const unknownPort = manifest.consumes.find((id) => !knownPorts.has(id));
  if (unknownPort !== undefined) return `Unknown port: ${unknownPort}`;
  const duplicateTool = duplicatesOf(manifest.tools.map(({ id }) => id))[0];
  if (duplicateTool !== undefined) return `Duplicated tool id: ${duplicateTool}`;
  const lacking = manifest.tools
    .flatMap(({ id, handles }) => handles.map((handle) => ({ id, handle })))
    .find(({ handle }) => !entries.has(ENTRY_OF_TOOL_HANDLE[handle]));
  if (lacking !== undefined) {
    return `Tool "${lacking.id}" handles ${lacking.handle} without entry ${ENTRY_OF_TOOL_HANDLE[lacking.handle]}`;
  }
  if (entries.has(WIRE_ENTRIES.viewSettings.number) && manifest.settingsGroup === undefined) {
    return "Entry 11 needs settingsGroup";
  }
  const hasOccupies = entries.has(WIRE_ENTRIES.stateOccupies.number);
  if (hasOccupies !== entries.has(WIRE_ENTRIES.stateRelocate.number)) {
    return "Entries 18 and 19 come as a pair";
  }
  if (hasOccupies && manifest.state === undefined) return "Entries 18 and 19 need a state";
  return undefined;
};

export const checkManifest = (
  manifest: WireManifest,
  context: {
    readonly usedTags: ReadonlySet<number>;
    readonly knownPorts: ReadonlyMap<string, AnyPort>;
  },
): void => {
  if (manifest.tag < EXTERNAL_PLUGIN_TAG_MIN || manifest.tag > PLUGIN_TAG_MAX) {
    throw new WasmPluginError(
      "tag-range",
      `tag must be ${EXTERNAL_PLUGIN_TAG_MIN}..${PLUGIN_TAG_MAX}: ${manifest.tag}`,
    );
  }
  if (context.usedTags.has(manifest.tag)) {
    throw new WasmPluginError("tag-collision", `tag ${manifest.tag} is already used`);
  }
  if (manifest.state !== undefined && manifest.state.capacity > EXTERNAL_PLUGIN_STATE_MAX) {
    throw new WasmPluginError(
      "capacity",
      `state.capacity must be at most ${EXTERNAL_PLUGIN_STATE_MAX}: ${manifest.state.capacity}`,
    );
  }
  const problem = manifestProblemOf(manifest, context.knownPorts);
  if (problem !== undefined) throw new WasmPluginError("manifest", problem);
};
