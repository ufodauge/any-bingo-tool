import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import type { InputValue, ViewNode } from "@any-bingo/contract/view.ts";
import { createDefaultGameStatus, type GameStatus } from "@any-bingo/engine/status.ts";
import { resolveTool, type ToolEntry } from "@any-bingo/engine/tools.ts";
import { createStore, Provider } from "jotai";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, vi } from "vite-plus/test";

import { activeToolAtom } from "#/app/activeTool.ts";
import { builtinRegistry } from "#/app/registry.ts";
import { applyIntentAtom } from "#/app/run.ts";
import { toolEntriesAtom } from "#/app/scope.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { statusCodec } from "#/app/statusCodec.ts";
import { IconResourcesContext } from "#/core/view/context.ts";
import { BoardView } from "#/features/board/BoardView.tsx";
import { GestureContext, useToolGesture, type ToolGesture } from "#/features/board/gesture.ts";
import { iconResourceItemsAtom } from "#/features/store/iconResource.ts";
import { boardsAtom } from "#/features/store/layout.ts";

export type Store = ReturnType<typeof createStore>;

type FakeLocation = { href: string; pathname: string };

const PAGE_URL = "http://localhost/";

const memoryStorage = (initial: Record<string, string>): Storage => {
  const entries = new Map(Object.entries(initial));
  return {
    get length() {
      return entries.size;
    },
    clear: () => entries.clear(),
    getItem: (key) => entries.get(key) ?? null,
    key: (index) => [...entries.keys()][index] ?? null,
    removeItem: (key) => void entries.delete(key),
    setItem: (key, value) => void entries.set(key, value),
  };
};

let currentLocation: FakeLocation = { href: PAGE_URL, pathname: "/" };

export const stubBrowser = (): void => {
  beforeEach(() => {
    currentLocation = { href: PAGE_URL, pathname: "/" };
    const location = currentLocation;
    const window = Object.assign(new EventTarget(), {
      localStorage: memoryStorage({}),
      sessionStorage: memoryStorage({}),
    });
    vi.stubGlobal("location", location);
    vi.stubGlobal("document", { location });
    vi.stubGlobal("window", window);
    vi.stubGlobal("history", {
      state: null,
      replaceState: (_state: unknown, _title: string, url: string) => {
        location.href = `http://localhost${url}`;
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
};

export const pageUrl = (): string => currentLocation.href;

export const encodedStatusInPageUrl = (): string | null =>
  new URL(currentLocation.href).searchParams.get("s");

export const openPageAt = (search: string): void => {
  currentLocation.href = `${PAGE_URL}${search}`;
};

export const openPageWith = (status: GameStatus): void => {
  currentLocation.href = `${PAGE_URL}?s=${statusCodec.encodeToBase64Url(status)}`;
};

export const statusOf = (edit: (status: GameStatus) => GameStatus): GameStatus =>
  edit(createDefaultGameStatus(builtinRegistry.defaultLayout.tag!));

export const gameWith = (edit: (status: GameStatus) => GameStatus = (s) => s): Store => {
  openPageWith(statusOf(edit));
  return createStore();
};

export const currentStatus = (store: Store): GameStatus => store.get(gameStatusAtom);

export const toolEntryOf = (store: Store, toolId: string): ToolEntry => {
  const entry = resolveTool(store.get(toolEntriesAtom), toolId);
  if (entry === undefined || entry.id !== toolId) throw new Error(`Unknown tool "${toolId}"`);
  return entry;
};

export const chooseTool = (store: Store, toolId: string): void => {
  toolEntryOf(store, toolId);
  store.set(activeToolAtom, toolId);
};

export const intentTo = (
  store: Store,
  pluginId: PluginId,
  intent: unknown,
  input: InputValue,
): void => {
  store.set(applyIntentAtom, pluginId, intent, input);
};

export const chooseNumber = (store: Store, pluginId: PluginId, intent: unknown, value: number) => {
  intentTo(store, pluginId, intent, { kind: "number", value });
};

const gestureOf = (store: Store): ToolGesture => {
  let found: ToolGesture | undefined;
  const Probe = ({ onGesture }: { onGesture: (gesture: ToolGesture) => void }): ReactNode => {
    onGesture(useToolGesture());
    return null;
  };
  renderToStaticMarkup(
    <Provider store={store}>
      <GestureContext value={{ current: undefined }}>
        <Probe onGesture={(gesture) => (found = gesture)} />
      </GestureContext>
    </Provider>,
  );
  if (found === undefined) throw new Error("gesture hook was not rendered");
  return found;
};

export const POINTER_UP = "pointerup";

export const dragAcross = (store: Store, toolId: string, targets: readonly Target[]): void => {
  const [first, ...rest] = targets;
  if (first === undefined) return;
  const entry = toolEntryOf(store, toolId);
  const gesture = gestureOf(store);
  gesture.press(entry, first);
  for (const target of rest) gesture.enter(entry, target);
  gesture.release(entry, targets.at(-1)!);
  window.dispatchEvent(new Event(POINTER_UP));
};

export const clickOn = (store: Store, toolId: string, target: Target): void => {
  gestureOf(store).click(toolEntryOf(store, toolId), target);
};

export const tileAt = (boardIndex: number, key: number): Target => ({
  kind: "tile",
  boardIndex,
  key,
});

export const edgeAt = (boardIndex: number, edge: number): Target => ({
  kind: "edge",
  boardIndex,
  edge,
});

export const unitAt = (boardIndex: number, unit: number): Target => ({
  kind: "unit",
  boardIndex,
  unit,
});

export const badgeAt = (boardIndex: number, key: number, badgeId: string): Target => ({
  kind: "badge",
  boardIndex,
  key,
  badgeId,
});

export const renderBoard = (store: Store, boardIndex: number): string => {
  const board = store.get(boardsAtom)[boardIndex];
  if (board === undefined) throw new Error(`No board ${boardIndex}`);
  return renderToStaticMarkup(
    <Provider store={store}>
      <IconResourcesContext value={store.get(iconResourceItemsAtom)}>
        <GestureContext value={{ current: undefined }}>
          <BoardView board={board} boardIndex={boardIndex} scale={100} />
        </GestureContext>
      </IconResourcesContext>
    </Provider>,
  );
};

export const renderWith = (store: Store, node: ReactNode): string =>
  renderToStaticMarkup(<Provider store={store}>{node}</Provider>);

export const countOf = (html: string, needle: string): number => html.split(needle).length - 1;

type AnyViewNode = ViewNode<unknown>;

const childrenOf = (node: AnyViewNode): readonly AnyViewNode[] => {
  switch (node.kind) {
    case "group":
      return node.children;
    case "sides":
      return [node.top, node.right, node.bottom, node.left];
    default:
      return [];
  }
};

export const findViewNode = (
  nodes: readonly AnyViewNode[],
  matches: (node: AnyViewNode) => boolean,
): AnyViewNode | undefined => {
  for (const node of nodes) {
    if (matches(node)) return node;
    const inner = findViewNode(childrenOf(node), matches);
    if (inner !== undefined) return inner;
  }
  return undefined;
};

export const pressButtonLabelled = (
  store: Store,
  views: readonly { readonly pluginId: PluginId; readonly value: readonly AnyViewNode[] }[],
  label: string,
): void => {
  for (const { pluginId, value } of views) {
    const node = findViewNode(value, (n) => n.kind === "button" && n.label === label);
    if (node?.kind === "button") {
      intentTo(store, pluginId, node.intent, { kind: "none" });
      return;
    }
  }
  throw new Error(`No button labelled "${label}"`);
};
