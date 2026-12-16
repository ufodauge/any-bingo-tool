import type { Topology } from "@any-bingo/contract/topology/topology.ts";
import { atom, createStore, Provider } from "jotai";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, vi } from "vite-plus/test";

import { activeToolAtom } from "#/app/activeTool.ts";
import { plugins } from "#/app/registry.ts";
import { BoardView } from "#/core/board/BoardView.tsx";
import type { BoardData } from "#/core/board/types.ts";
import { RegistryContext, type IconItemsAtom } from "#/core/plugin/context.ts";
import { computeLayouts, topologyOf } from "#/core/plugin/layout.ts";
import { iconResourceItemsAtom } from "#/features/store/iconResource.ts";
import { queryParamsAtom } from "#/features/store/queryParams.ts";
import { layoutGridPlugin } from "#/plugins/layout-grid/index.ts";

export type Store = ReturnType<typeof createStore>;

export const stubBrowserLocation = (): void => {
  const location = { href: "http://localhost/", pathname: "/" };
  beforeEach(() => {
    location.href = "http://localhost/";
    vi.stubGlobal("document", { location });
    vi.stubGlobal("history", {
      state: null,
      replaceState: (_state: unknown, _title: string, url: string) => {
        location.href = `http://localhost${url}`;
      },
    });
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
};

export const boardOf = (topology: Topology): BoardData => ({
  topology,
  contents: topology.tiles.map((_, i) => ({ pathImage: `p${i}`, url: `/icons/${i}.png` })),
});

export const gridBoard = (size: number): BoardData => {
  const [layout] = computeLayouts({
    layout: layoutGridPlugin.layout!,
    options: undefined,
    size,
    boardCount: 1,
    seed: 1,
    boardSeeds: undefined,
  });
  return boardOf(topologyOf(layout!));
};

export const renderBoard = (
  store: Store,
  board: BoardData,
  iconItemsAtom: IconItemsAtom = iconResourceItemsAtom,
): string =>
  renderToStaticMarkup(
    <Provider store={store}>
      <RegistryContext value={{ pluginsAtom: atom(plugins), activeToolAtom, iconItemsAtom }}>
        <BoardView board={board} boardIndex={0} scale={100} />
      </RegistryContext>
    </Provider>,
  );

export const withPalette = (store: Store, palette: string[]): void => {
  const status = store.get(queryParamsAtom);
  store.set(queryParamsAtom, { ...status, core: { ...status.core, palette } });
};

export const countOf = (html: string, needle: string): number => html.split(needle).length - 1;
