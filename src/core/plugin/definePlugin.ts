import {
  EXTERNAL_PLUGIN_TAG_MIN,
  PLUGIN_TAG_MAX,
  PLUGIN_TAG_MIN,
} from "@any-bingo/contract/limits.ts";
import type { EdgeId, Lattice, Tile, Topology } from "@any-bingo/contract/topology/topology.ts";
import type { Placement } from "@any-bingo/contract/util/geometry.ts";
import type { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { atom, type createStore, type WritableAtom } from "jotai";
import type { ComponentType, CSSProperties, FC } from "react";

import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import type { StateSpec } from "#/core/state/spec.ts";

type LayoutInput<O> = {
  readonly options: O;
  readonly size: number;
  readonly boardIndex: number;
  readonly rng: SplitMix64;
};

export type LayoutResult = {
  readonly lattice: Lattice;
  readonly present: Uint8Array;
  readonly rects: readonly Placement[];
  readonly contentSlots: number;
};

export type LayoutProvider<O> = {
  readonly id: string;
  readonly label: string;
  readonly seedDependent: boolean;
  compute(input: LayoutInput<O>): LayoutResult;
  lattice(input: { readonly options: O; readonly size: number }): Lattice;
};

export type StateOwner<T> = { readonly tag?: number; readonly state?: StateSpec<T> };

export type AtomStore = ReturnType<typeof createStore>;

export type TileBadge = {
  readonly id: string;
  readonly imageUrl?: string;
  readonly ringColor?: string;
};

export type TileAppearance = {
  readonly background: string;
  readonly ring?: { readonly color: string };
  readonly badges?: readonly TileBadge[];
  readonly content:
    | { readonly kind: "icon"; readonly url?: string }
    | { readonly kind: "concealed"; readonly label: string };
};

export type TileContext = {
  readonly boardIndex: number;
  readonly tile: Tile;
  readonly tileIndex: number;
  readonly palette: readonly string[];
  readonly iconUrls: readonly string[];
  readonly get: <T>(plugin: StateOwner<T>) => T;
};

export type TileDecorator<S> = (app: TileAppearance, ctx: TileContext, state: S) => TileAppearance;

export type BoardSlotProps = { readonly boardIndex: number; readonly topology: Topology };

export type BoardGridProps = { readonly className: string; readonly style: CSSProperties };

export type BoardOverlayProps = BoardSlotProps & { readonly gridProps: BoardGridProps };

export type CellMenuProps = BoardSlotProps & {
  readonly tile: Tile;
  readonly close: () => void;
};

type TilePointerEvent = BoardSlotProps & {
  readonly kind: "click" | "down" | "drag-enter";
  readonly tile: Tile;
  readonly store: AtomStore;
};

type EdgePointerEvent = BoardSlotProps & {
  readonly kind: "down" | "drag-enter";
  readonly edge: EdgeId;
  readonly store: AtomStore;
};

type BadgePointerEvent = BoardSlotProps & {
  readonly tile: Tile;
  readonly badgeId: string;
  readonly store: AtomStore;
};

export type ToolDef = {
  readonly id: string;
  readonly label: string;
  readonly forLayout?: number;
  readonly primary?: true;
  readonly Icon: ComponentType<{ className?: string }>;
  readonly Options?: FC;
  readonly onTile?: (e: TilePointerEvent) => void;
  readonly onBadge?: (e: BadgePointerEvent) => void;
  readonly edgeTargets?: boolean;
  readonly onEdge?: (e: EdgePointerEvent) => void;
};

export type SettingsGroup = "grid" | "marker";

export type PluginDef<S = undefined> = {
  readonly id: string;
  readonly tag?: number;
  readonly label: string;
  readonly Icon?: ComponentType<{ className?: string }>;
  readonly requires?: readonly string[];
  readonly enabledByDefault?: true;
  readonly state?: StateSpec<S>;
  readonly layout?: LayoutProvider<S>;
  readonly decorateTile?: TileDecorator<S>;
  readonly decorateOrder?: number;
  readonly BoardOverlay?: FC<BoardOverlayProps>;
  readonly tools?: readonly ToolDef[];
  readonly CellMenuSection?: FC<CellMenuProps>;
  readonly panels?: {
    readonly BoardHeader?: FC<BoardSlotProps>;
    readonly TeamColumn?: FC<{ teamIndex: number }>;
    readonly Settings?: FC;
    readonly settingsGroup?: SettingsGroup;
  };
};

export type Plugin<S> = PluginDef<S> & {
  readonly stateAtom: WritableAtom<S, [S], void>;
};

export type ErasedPlugin = PluginDef<unknown>;

export const eraseDef = <S>(def: PluginDef<S>): ErasedPlugin => def as unknown as ErasedPlugin;

export const erasePlugin = <S>(plugin: Plugin<S>): ErasedPlugin => eraseDef(plugin);

const isValidTag = (tag: number): boolean =>
  Number.isInteger(tag) && tag >= PLUGIN_TAG_MIN && tag <= PLUGIN_TAG_MAX;

const memoizeEmpty = <S>(empty: () => S): (() => S) => {
  let cached: { value: S } | undefined;
  return () => (cached ??= { value: empty() }).value;
};

const hasValidTag = ({
  tag,
  state,
  layout,
}: {
  tag?: number;
  state?: unknown;
  layout?: unknown;
}): boolean => (tag === undefined ? state === undefined && layout === undefined : isValidTag(tag));

export const definePlugin = <S = undefined>(
  plugin: PluginDef<S> | (() => PluginDef<S>),
): Plugin<S> => {
  const def = plugin instanceof Function ? plugin() : plugin;
  const { tag } = def;

  if (!hasValidTag(def)) {
    throw Error(`Plugin "${def.id}": tag must be ${PLUGIN_TAG_MIN}..${PLUGIN_TAG_MAX}`);
  }
  if (def.panels?.Settings !== undefined && def.panels.settingsGroup === undefined) {
    throw Error(`Plugin "${def.id}": panels.Settings needs settingsGroup`);
  }

  const state = def.state && { ...def.state, empty: memoizeEmpty(def.state.empty) };

  const stateAtom: WritableAtom<S, [S], void> = state
    ? atom(
        (get) => (get(gameStatusAtom).sections[tag!] as S | undefined) ?? state.empty(),
        (get, set, next: S) => {
          const status = structuredClone(get(gameStatusAtom));
          status.sections[tag!] = next;
          set(gameStatusAtom, status);
        },
      )
    : atom(
        () => undefined as S,
        () => {},
      );

  return { ...def, state, stateAtom };
};

export const assertUniquePlugins = (plugins: readonly ErasedPlugin[]): void => {
  const tags = new Map<number, string>();
  const ids = new Set<string>();
  for (const { id, tag } of plugins) {
    if (tag !== undefined) {
      const owner = tags.get(tag);
      if (owner !== undefined) {
        throw new Error(`Plugin tag ${tag} is used by both "${owner}" and "${id}"`);
      }
      tags.set(tag, id);
    }
    if (ids.has(id)) {
      throw new Error(`Plugin id "${id}" is duplicated`);
    }
    ids.add(id);
  }
};

export const assertBuiltinTags = (plugins: readonly ErasedPlugin[]): void => {
  const external = plugins.find(({ tag }) => tag !== undefined && tag >= EXTERNAL_PLUGIN_TAG_MIN);
  if (external !== undefined) {
    throw new Error(
      `Built-in plugin "${external.id}" has tag ${external.tag} (reserved for external plugins)`,
    );
  }
};
