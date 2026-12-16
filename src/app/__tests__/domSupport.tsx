import { createDefaultGameStatus, type GameStatus } from "@any-bingo/engine/status.ts";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { afterEach, beforeEach } from "vite-plus/test";

import { App } from "#/App.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { statusCodec } from "#/app/statusCodec.ts";
import { startUndoRedoShortcuts } from "#/features/undoRedoShortcuts.ts";

type Store = ReturnType<typeof createStore>;

const POPOVER_OPEN = "data-popover-open";

const setPopoverOpen = (element: HTMLElement, open: boolean): void => {
  if (element.hasAttribute(POPOVER_OPEN) === open) return;
  element.toggleAttribute(POPOVER_OPEN, open);
  element.style.display = open ? "block" : "";
  element.dispatchEvent(Object.assign(new Event("toggle"), { newState: open ? "open" : "closed" }));
};

const installPopoverApi = (): void => {
  const proto = HTMLElement.prototype;
  proto.showPopover = function showPopover() {
    setPopoverOpen(this, true);
  };
  proto.hidePopover = function hidePopover() {
    setPopoverOpen(this, false);
  };
  proto.togglePopover = function togglePopover(force?: boolean) {
    const open = force ?? !this.hasAttribute(POPOVER_OPEN);
    setPopoverOpen(this, open);
    return open;
  };
  document.addEventListener(
    "click",
    ({ target }) => {
      if (!(target instanceof Element)) return;
      const id = target.closest("[popovertarget]")?.getAttribute("popovertarget");
      const popover = id === null || id === undefined ? null : document.getElementById(id);
      if (popover !== null) popover.togglePopover();
    },
    { capture: true },
  );
};

const installDialogApi = (): void => {
  const proto = HTMLDialogElement.prototype;
  proto.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  proto.close = function close() {
    this.removeAttribute("open");
  };
};

installPopoverApi();
installDialogApi();

const pageUrlOf = (status: GameStatus): string => `/?s=${statusCodec.encodeToBase64Url(status)}`;

const statusOf = (edit: (status: GameStatus) => GameStatus = (s) => s): GameStatus =>
  edit(createDefaultGameStatus(builtinRegistry.defaultLayout.tag!));

const ICON_COUNT = 4;

const cachedIcons = Array.from({ length: ICON_COUNT }, (_, i) => ({
  id: `icon-${i}`,
  url: `/icons/${i}.png`,
}));

const resetBrowser = (): void => {
  localStorage.clear();
  localStorage.setItem("icons:resource-cache", JSON.stringify(cachedIcons));
  history.replaceState(null, "", "/");
};

export const stubBrowserBetweenTests = (): void => {
  beforeEach(resetBrowser);
  afterEach(cleanup);
};

export type RenderedApp = {
  store: Store;
  screen: ReturnType<typeof within>;
  board: (boardIndex: number) => HTMLElement;
  tile: (boardIndex: number, key: number) => HTMLElement;
  edge: (boardIndex: number, edge: number) => HTMLElement;
  unit: (boardIndex: number, unit: number) => HTMLElement;
  badge: (boardIndex: number, key: number) => HTMLElement;
  wallEdges: (boardIndex: number) => number[];
  stopShortcuts: () => void;
};

const queryOne = (root: HTMLElement, selector: string): HTMLElement => {
  const found = root.querySelector<HTMLElement>(selector);
  if (found === null) throw new Error(`No element for ${selector}`);
  return found;
};

export const openApp = (edit: (status: GameStatus) => GameStatus = (s) => s): RenderedApp => {
  history.replaceState(null, "", pageUrlOf(statusOf(edit)));
  const store = createStore();
  const stopShortcuts = startUndoRedoShortcuts(store);
  const rendered = render(
    <Provider store={store}>
      <App />
    </Provider>,
  );
  const container = rendered.container;
  const board = (boardIndex: number) => queryOne(container, `[data-board="${boardIndex}"]`);
  return {
    store,
    screen: within(document.body),
    board,
    tile: (boardIndex, key) => queryOne(board(boardIndex), `[data-tile="${key}"]`),
    edge: (boardIndex, edge) => queryOne(board(boardIndex), `[data-edge="${edge}"]`),
    unit: (boardIndex, unit) => queryOne(board(boardIndex), `[data-unit="${unit}"]`),
    badge: (boardIndex, key) =>
      queryOne(queryOne(board(boardIndex), `[data-tile="${key}"]`), "[data-badge]"),
    wallEdges: (boardIndex) =>
      Array.from(board(boardIndex).querySelectorAll("[data-wall]"), (element) =>
        Number(element.getAttribute("data-wall")),
      ),
    stopShortcuts,
  };
};

const PRIMARY_DRAG = { button: 0, buttons: 1 } as const;

const pressOn = (element: Element): void => {
  fireEvent.pointerDown(element, PRIMARY_DRAG);
};

export const dragOver = (element: Element, init: { buttons?: number } = {}): void => {
  fireEvent.pointerEnter(element, { ...PRIMARY_DRAG, ...init });
};

const releaseOn = (element: Element): void => {
  fireEvent.pointerUp(element, { button: 0, buttons: 0 });
};

export const dragAcross = (elements: readonly Element[]): void => {
  const [first, ...rest] = elements;
  if (first === undefined) return;
  pressOn(first);
  for (const element of rest) dragOver(element);
  releaseOn(elements.at(-1)!);
};

export const clickOn = (element: Element): void => {
  dragAcross([element]);
  fireEvent.click(element);
};

const inClosedDialog = (element: Element): boolean =>
  element.closest("dialog:not([open])") !== null;

const shownByRole = (role: "button" | "radio", name: string | RegExp): HTMLElement => {
  const found = within(document.body)
    .getAllByRole(role, { name })
    .filter((element) => !inClosedDialog(element));
  if (found.length !== 1)
    throw new Error(`Expected one ${role} named ${String(name)}, got ${found.length}`);
  return found[0]!;
};

export const pressButton = (name: string | RegExp): void => {
  fireEvent.click(shownByRole("button", name));
};

export const chooseRadio = (name: string | RegExp): void => {
  fireEvent.click(shownByRole("radio", name));
};

export const isPressed = (name: string | RegExp): boolean =>
  shownByRole("button", name).getAttribute("aria-pressed") === "true";

export const paletteIndexOf = (tile: HTMLElement): number => {
  const match = /var\(--palette-(?<index>\d+)\)/.exec(tile.getAttribute("style") ?? "");
  return match?.groups === undefined ? 0 : Number(match.groups.index);
};

export const openSettings = (): void => {
  pressButton("設定");
};

export const closeSettings = (): void => {
  document.querySelectorAll("dialog").forEach((dialog) => dialog.close());
};

export const enablePlugin = (label: string): void => {
  openSettings();
  pressButton(label);
  closeSettings();
};
