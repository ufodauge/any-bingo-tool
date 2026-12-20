import { createDefaultGameStatus, type GameStatus } from "@any-bingo/engine/status.ts";
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { afterEach, beforeEach } from "vite-plus/test";

import { App } from "#/App.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { statusCodec } from "#/app/statusCodec.ts";
import { startUndoRedoShortcuts } from "#/features/undoRedoShortcuts.ts";
import { boardMessages } from "#/messages/board.ts";
import { headerMessages } from "#/messages/header.ts";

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

const TILE_PX = 50;

const rectAt = (left: number, top: number, size = TILE_PX): DOMRect =>
  ({
    x: left,
    y: top,
    left,
    top,
    right: left + size,
    bottom: top + size,
    width: size,
    height: size,
    toJSON: () => ({}),
  }) as DOMRect;

const numberStyle = (element: HTMLElement, name: string): number =>
  Number.parseFloat(element.style.getPropertyValue(name)) || 0;

const overlayRectOf = (overlay: HTMLElement): DOMRect => {
  const [dx = 0, dy = 0] = overlay.style
    .getPropertyValue("--dnd-translate")
    .split(" ")
    .map((value) => Number.parseFloat(value) || 0);
  return rectAt(numberStyle(overlay, "--dnd-left") + dx, numberStyle(overlay, "--dnd-top") + dy);
};

const layoutRectOf = (element: Element): DOMRect => {
  const overlay = element.closest<HTMLElement>("[data-dnd-overlay]");
  if (overlay !== null) return overlayRectOf(overlay);
  const tile = element.closest<HTMLElement>("[data-tile]");
  const board = element.closest("[data-board]");
  if (tile === null || board === null) return rectAt(0, 0, 0);
  const columns = Math.sqrt(board.querySelectorAll("[data-tile]").length);
  const key = Number(tile.dataset.tile);
  return rectAt((key % columns) * TILE_PX, Math.floor(key / columns) * TILE_PX);
};

const installDragEnvironment = (): void => {
  class InertObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): [] {
      return [];
    }
  }
  const inert = InertObserver as unknown as typeof IntersectionObserver;
  globalThis.IntersectionObserver ??= inert;
  globalThis.ResizeObserver ??= InertObserver as unknown as typeof ResizeObserver;
  const stubs = {
    getAnimations: () => [],
    scrollIntoView(this: Element) {
      revealedElements.push(this);
    },
    elementFromPoint: () => null,
    getBoundingClientRect(this: Element) {
      return layoutRectOf(this);
    },
  };
  for (const [name, value] of Object.entries(stubs)) {
    Object.defineProperty(name === "elementFromPoint" ? document : Element.prototype, name, {
      configurable: true,
      value,
    });
  }
  Object.defineProperty(document, "getAnimations", {
    configurable: true,
    value: stubs.getAnimations,
  });
};

const revealedElements: Element[] = [];

export const lastRevealedElement = (): Element | undefined => revealedElements.at(-1);

installPopoverApi();
installDialogApi();
installDragEnvironment();

const pageUrlOf = (status: GameStatus): string => `/?s=${statusCodec.encodeToBase64Url(status)}`;

const statusOf = (edit: (status: GameStatus) => GameStatus = (s) => s): GameStatus =>
  edit(createDefaultGameStatus(builtinRegistry.defaultLayout.tag!));

const ICON_COUNT = 4;

const cachedIcons = Array.from({ length: ICON_COUNT }, (_, i) => ({
  id: `icon-${i}`,
  url: `/icons/${i}.png`,
}));

const resetBrowser = (): void => {
  revealedElements.length = 0;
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

const POINTER = { pointerId: 1, isPrimary: true, pointerType: "mouse", button: 0 } as const;
const SETTLE_MS = 40;
const ACTIVATION_NUDGE_PX = 8;
const OUTSIDE_BOARD = { clientX: -500, clientY: -500 } as const;

const settle = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  });

const centerOf = (element: Element): { clientX: number; clientY: number } => {
  const { left, top, width, height } = layoutRectOf(element);
  return { clientX: left + width / 2, clientY: top + height / 2 };
};

export type Held = {
  moveOver(element: Element): Promise<void>;
  moveOutsideBoard(): Promise<void>;
  drop(): Promise<void>;
  cancelWithEscape(): Promise<void>;
};

export const grabWithPointer = async (source: Element): Promise<Held> => {
  const start = centerOf(source);
  await act(async () => {
    fireEvent.pointerDown(source, { ...POINTER, ...start, buttons: 1 });
  });
  const move = async (position: { clientX: number; clientY: number }) => {
    await act(async () => {
      fireEvent.pointerMove(document, { ...POINTER, ...position, buttons: 1 });
    });
    await settle();
  };
  await move({ clientX: start.clientX + ACTIVATION_NUDGE_PX, clientY: start.clientY });
  return {
    moveOver: async (element) => {
      await move(centerOf(element));
      await move(centerOf(element));
    },
    moveOutsideBoard: () => move(OUTSIDE_BOARD),
    drop: async () => {
      await act(async () => {
        fireEvent.pointerUp(document, { ...POINTER, buttons: 0 });
      });
      await settle();
    },
    cancelWithEscape: async () => {
      await act(async () => {
        fireEvent.keyDown(document.body, { key: "Escape" });
      });
      await settle();
    },
  };
};

export const grabAndDrop = async (source: Element, over: Element): Promise<void> => {
  const held = await grabWithPointer(source);
  await held.moveOver(over);
  await held.drop();
};

export const clickOn = (element: Element): void => {
  dragAcross([element]);
  fireEvent.click(element);
};

const inClosedDialog = (element: Element): boolean =>
  element.closest("dialog:not([open])") !== null;

const shownByRole = (role: "button" | "radio" | "checkbox", name: string | RegExp): HTMLElement => {
  const found = within(document.body)
    .getAllByRole(role, { name })
    .filter((element) => !inClosedDialog(element));
  if (found.length !== 1)
    throw new Error(`Expected one ${role} named ${String(name)}, got ${found.length}`);
  return found[0]!;
};

export const shownDialogs = (): HTMLElement[] =>
  within(document.body)
    .queryAllByRole("dialog", { hidden: true })
    .filter((dialog) => !inClosedDialog(dialog));

export const outermostDialog = (): HTMLElement => shownDialogs()[0]!;

export const pressButton = (name: string | RegExp): void => {
  fireEvent.click(shownByRole("button", name));
};

export const chooseRadio = (name: string | RegExp): void => {
  fireEvent.click(shownByRole("radio", name));
};

export const isChecked = (name: string | RegExp): boolean =>
  (shownByRole("checkbox", name) as HTMLInputElement).checked;

export const isPressed = (name: string | RegExp): boolean =>
  shownByRole("button", name).getAttribute("aria-pressed") === "true";

export const emphasisOf = (button: HTMLElement): string | null =>
  button.getAttribute("data-variant");

export const openCellMenu = (app: RenderedApp, key: number): HTMLElement => {
  const trigger = within(app.tile(0, key)).getByRole("button", { name: boardMessages.cellMenu });
  fireEvent.click(trigger);
  return document.getElementById(trigger.getAttribute("popovertarget")!)!;
};

export const tooltipsShownBy = (element: HTMLElement): HTMLElement[] => {
  fireEvent.pointerEnter(element);
  fireEvent.focus(element);
  return within(document.body)
    .queryAllByRole("tooltip", { hidden: true })
    .filter((tip) => tip.hasAttribute(POPOVER_OPEN));
};

export const tileContentsIn = (root: HTMLElement): HTMLElement[] =>
  within(root).queryAllByTestId("tile-content");

export const paletteIndexOf = (tile: HTMLElement): number => {
  const match = /var\(--palette-(?<index>\d+)\)/.exec(tile.getAttribute("style") ?? "");
  return match?.groups === undefined ? 0 : Number(match.groups.index);
};

export const openSettings = (): void => {
  pressButton(headerMessages.openSettings);
};

export const closeSettings = (): void => {
  within(document.body)
    .queryAllByRole("dialog", { hidden: true })
    .forEach((dialog) => (dialog as HTMLDialogElement).close());
};

export const toggleFeature = (name: string | RegExp): void => {
  fireEvent.click(shownByRole("checkbox", name));
};

export const enablePlugin = (label: string): void => {
  openSettings();
  toggleFeature(label);
  closeSettings();
};

export const pressSetting = (label: string): void => {
  openSettings();
  pressButton(label);
  closeSettings();
};
