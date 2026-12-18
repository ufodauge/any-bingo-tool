import type { TileRef } from "@any-bingo/contract/appearance.ts";
import { refine, restBytes } from "@any-bingo/contract/codec/codec.ts";
import { ENGINE_PORTS } from "@any-bingo/contract/context.ts";
import { NO_OPS } from "@any-bingo/contract/op.ts";
import { ALLOW } from "@any-bingo/contract/op.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { AnyPort } from "@any-bingo/contract/port.ts";
import type { CommandEnvelope } from "@any-bingo/contract/port.ts";
import type { LocalStateDecl, SharedStateDecl, TileBoundDecl } from "@any-bingo/contract/state.ts";
import type { ToolDecl } from "@any-bingo/contract/tool.ts";
import { WIRE_ENTRIES } from "@any-bingo/contract/wire/entries.ts";
import { WIRE_LOCAL_BYTES_MAX } from "@any-bingo/contract/wire/limits.ts";
import type {
  ToolHandle,
  WireManifest,
  WireToolManifest,
} from "@any-bingo/contract/wire/manifest.ts";

import {
  createEntryCaller,
  type CallContext,
  type EntryCaller,
  type ErasedContext,
} from "#/caller.ts";
import { compactEdgeDecoration, compactTileDecoration } from "#/decoration.ts";
import type { HealthCell } from "#/health.ts";
import type { WasmModule } from "#/module.ts";
import { isByteArray, opsOf, wireEnvelopeOf, type OpRules } from "#/ops.ts";
import { portsById } from "#/ports.ts";

type ErasedToolDecl = NonNullable<AnyPluginDefinition["tools"]>[number];

const EMPTY_BYTES = new Uint8Array(0);

const stateOnlyContext = (state: Uint8Array): CallContext => ({
  state,
  local: [],
  read: () => {
    throw new Error("A state entry reads no port");
  },
});

const tileBoundOf = (
  call: EntryCaller,
  state: NonNullable<WireManifest["state"]>,
): TileBoundDecl<Uint8Array> => ({
  occupies: (bytes, at) =>
    call(WIRE_ENTRIES.stateOccupies, stateOnlyContext(bytes), at, (occupied) => occupied) ?? false,
  relocate: (bytes, move) => {
    const moved = call(WIRE_ENTRIES.stateRelocate, stateOnlyContext(bytes), move, (next) => next);
    return moved === undefined || moved.length > state.capacity ? bytes : moved;
  },
});

const hasTileBound = (manifest: WireManifest): boolean =>
  manifest.entries.includes(WIRE_ENTRIES.stateOccupies.number);

const sharedStateOf = (
  call: EntryCaller,
  manifest: WireManifest,
  state: NonNullable<WireManifest["state"]>,
): SharedStateDecl<Uint8Array> => ({
  codec: refine(
    restBytes,
    (bytes) => bytes.length <= state.capacity,
    "The state exceeds its capacity",
  ),
  lifetime: state.lifetime,
  empty: () => EMPTY_BYTES,
  ...(hasTileBound(manifest) ? { tileBound: tileBoundOf(call, state) } : {}),
});

const localStateOf = (local: NonNullable<WireManifest["local"]>): LocalStateDecl<number[]> => ({
  persistence: local.persistence,
  empty: () => [],
  accept: (json) => (isByteArray(json) && json.length <= WIRE_LOCAL_BYTES_MAX ? json : undefined),
});

const toolOf = (
  call: EntryCaller,
  rules: OpRules,
  tool: WireToolManifest,
  index: number,
): ErasedToolDecl => {
  const handles = new Set<ToolHandle>(tool.handles);
  const decl: ToolDecl<ErasedContext, unknown, unknown> = {
    id: tool.id,
    label: tool.label,
    icon: tool.icon,
    ...(tool.primary === true ? { primary: true as const } : {}),
    listensTo: tool.listensTo,
    ...(tool.onlyWhenOwnSlotActive === true ? { onlyWhenOwnSlotActive: true as const } : {}),
    ...(tool.defaultWhenOwnSlotActive === true ? { defaultWhenOwnSlotActive: true as const } : {}),
    ...(handles.has("options")
      ? {
          options: (ctx) =>
            call(WIRE_ENTRIES.toolOptions, ctx, { tool: index }, (nodes) => nodes) ?? [],
        }
      : {}),
    ...(handles.has("click")
      ? {
          click: (ctx, target) =>
            call(WIRE_ENTRIES.toolClick, ctx, { tool: index, target }, (ops) =>
              opsOf(rules, ops),
            ) ?? NO_OPS,
        }
      : {}),
    ...(handles.has("press")
      ? {
          press: (ctx, target) =>
            call(WIRE_ENTRIES.toolPress, ctx, { tool: index, target }, (step) => ({
              ops: opsOf(rules, step.ops),
              memo: step.memo,
            })) ?? { ops: NO_OPS, memo: EMPTY_BYTES },
        }
      : {}),
    ...(handles.has("enter")
      ? {
          enter: (ctx, target, memo) =>
            call(
              WIRE_ENTRIES.toolEnter,
              ctx,
              { tool: index, target, memo: memo as Uint8Array },
              (step) => ({ ops: opsOf(rules, step.ops), memo: step.memo }),
            ) ?? { ops: NO_OPS, memo },
        }
      : {}),
    ...(handles.has("grabbable")
      ? {
          grabbable: (ctx, target) =>
            call(
              WIRE_ENTRIES.toolGrabbable,
              ctx,
              { tool: index, target },
              (grabbable) => grabbable,
            ) ?? false,
        }
      : {}),
    ...(handles.has("release")
      ? {
          release: (ctx, target, memo) =>
            call(
              WIRE_ENTRIES.toolRelease,
              ctx,
              { tool: index, target, memo: memo as Uint8Array },
              (ops) => opsOf(rules, ops),
            ) ?? NO_OPS,
        }
      : {}),
  };
  return decl as unknown as ErasedToolDecl;
};

const viewsOf = (call: EntryCaller, manifest: WireManifest): AnyPluginDefinition["views"] => {
  const entries = new Set(manifest.entries);
  const views: NonNullable<AnyPluginDefinition["views"]> = {
    ...(entries.has(WIRE_ENTRIES.viewBoardHeader.number)
      ? {
          boardHeader: (ctx, boardIndex) =>
            call(WIRE_ENTRIES.viewBoardHeader, ctx, { boardIndex }, (nodes) => nodes) ?? [],
        }
      : {}),
    ...(entries.has(WIRE_ENTRIES.viewTeamColumn.number)
      ? {
          teamColumn: (ctx, teamIndex) =>
            call(WIRE_ENTRIES.viewTeamColumn, ctx, { teamIndex }, (nodes) => nodes) ?? [],
        }
      : {}),
    ...(entries.has(WIRE_ENTRIES.viewGuide.number)
      ? { guide: (ctx) => call(WIRE_ENTRIES.viewGuide, ctx, {}, (nodes) => nodes) ?? [] }
      : {}),
    ...(entries.has(WIRE_ENTRIES.viewHandout.number)
      ? { handout: (ctx) => call(WIRE_ENTRIES.viewHandout, ctx, {}, (blocks) => blocks) ?? [] }
      : {}),
    ...(entries.has(WIRE_ENTRIES.viewCellMenu.number)
      ? {
          cellMenu: (ctx, at) =>
            call(WIRE_ENTRIES.viewCellMenu, ctx, at, (section) => section) ?? undefined,
        }
      : {}),
    ...(entries.has(WIRE_ENTRIES.viewSettings.number) && manifest.settingsGroup !== undefined
      ? {
          settings: {
            group: manifest.settingsGroup,
            render: (ctx) => call(WIRE_ENTRIES.viewSettings, ctx, {}, (nodes) => nodes) ?? [],
          },
        }
      : {}),
    ...(entries.has(WIRE_ENTRIES.viewPrompt.number)
      ? {
          prompt: (ctx) => call(WIRE_ENTRIES.viewPrompt, ctx, {}, (prompt) => prompt) ?? undefined,
        }
      : {}),
  };
  return Object.keys(views).length === 0 ? undefined : views;
};

export const definitionOf = ({
  module,
  health,
  knownPorts,
}: {
  readonly module: WasmModule;
  readonly health: HealthCell;
  readonly knownPorts: readonly AnyPort[];
}): AnyPluginDefinition => {
  const { manifest } = module;
  const portIndex = portsById(knownPorts);
  const consumed = manifest.consumes.map((id) => portIndex.get(id)!);
  const call = createEntryCaller(module, consumed, health);
  const entries = new Set(manifest.entries);
  const rules: OpRules = {
    stateCapacity: manifest.state?.capacity,
    hasLocal: manifest.local !== undefined,
    commandPorts: portsById([...ENGINE_PORTS, ...consumed]),
  };
  const views = viewsOf(call, manifest);
  return {
    id: manifest.id,
    tag: manifest.tag,
    label: manifest.label,
    icon: manifest.icon,
    ...(manifest.slot === undefined ? {} : { slot: manifest.slot }),
    ...(manifest.enabledByDefault === true ? { enabledByDefault: true as const } : {}),
    ...(manifest.conditions.length === 0 ? {} : { conditions: manifest.conditions }),
    ...(manifest.state === undefined
      ? {}
      : { state: sharedStateOf(call, manifest, manifest.state) }),
    ...(manifest.local === undefined ? {} : { local: localStateOf(manifest.local) }),
    ...(consumed.length === 0 ? {} : { consumes: consumed }),
    ...(manifest.layer === undefined ? {} : { layer: manifest.layer }),
    ...(entries.has(WIRE_ENTRIES.decorateTile.number)
      ? {
          decorateTile: (ctx: ErasedContext, at: TileRef) =>
            call(WIRE_ENTRIES.decorateTile, ctx, at, compactTileDecoration),
        }
      : {}),
    ...(entries.has(WIRE_ENTRIES.decorateEdge.number)
      ? {
          decorateEdge: (ctx: ErasedContext, boardIndex: number, edge: number) =>
            call(WIRE_ENTRIES.decorateEdge, ctx, { boardIndex, edge }, compactEdgeDecoration),
        }
      : {}),
    ...(manifest.tools.length === 0
      ? {}
      : { tools: manifest.tools.map((tool, index) => toolOf(call, rules, tool, index)) }),
    ...(views === undefined ? {} : { views }),
    ...(entries.has(WIRE_ENTRIES.handleIntent.number)
      ? {
          handleIntent: (ctx: ErasedContext, intent: unknown, input) =>
            call(WIRE_ENTRIES.handleIntent, ctx, { intent: intent as Uint8Array, input }, (ops) =>
              opsOf(rules, ops),
            ) ?? NO_OPS,
        }
      : {}),
    ...(entries.has(WIRE_ENTRIES.judge.number)
      ? {
          judge: (ctx: ErasedContext, command: CommandEnvelope) => {
            const envelope = wireEnvelopeOf(portIndex, command);
            return envelope === undefined
              ? ALLOW
              : (call(WIRE_ENTRIES.judge, ctx, envelope, (verdict) => verdict) ?? ALLOW);
          },
        }
      : {}),
    ...(entries.has(WIRE_ENTRIES.react.number)
      ? {
          react: (ctx: ErasedContext, applied: readonly CommandEnvelope[]) =>
            call(
              WIRE_ENTRIES.react,
              ctx,
              applied.flatMap((command) => wireEnvelopeOf(portIndex, command) ?? []),
              (ops) => opsOf(rules, ops),
            ) ?? NO_OPS,
        }
      : {}),
  } as AnyPluginDefinition;
};
