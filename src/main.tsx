import { getDefaultStore } from "jotai";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import { App } from "./App.tsx";
import { activeToolAtom } from "./app/activeTool.ts";
import { plugins } from "./app/registry.ts";
import { RegistryProvider } from "./core/plugin/context.tsx";
import {
  iconResourceItemsAtom as iconItemsAtom,
  startIconResourceLoading,
} from "./features/store/iconResource.ts";
import { startThemeSync } from "./features/store/theme.ts";
import { startUndoRedoShortcuts } from "./features/undoRedoShortcuts.ts";

// アプリ全体で 1 つの処理は React の外で始める。<Provider> を使っていないので、jotai の既定ストアが React 側と同一になる
const store = getDefaultStore();
const stops = [
  startThemeSync(store),
  startUndoRedoShortcuts(store),
  startIconResourceLoading(store),
];
import.meta.hot?.dispose(() => stops.forEach((stop) => stop()));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RegistryProvider
      plugins={plugins}
      activeToolAtom={activeToolAtom}
      iconItemsAtom={iconItemsAtom}
    >
      <App />
    </RegistryProvider>
  </StrictMode>,
);
