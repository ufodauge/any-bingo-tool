import { getDefaultStore } from "jotai";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "#/styles/index.css";
import { App } from "#/App.tsx";
import { activeToolAtom } from "#/app/activeTool.ts";
import { enabledPluginsAtom } from "#/app/pluginAtoms.ts";
import { RegistryProvider } from "#/core/plugin/context.tsx";
import { startExternalPluginLoading } from "#/features/store/externalPlugins.ts";
import {
  iconResourceItemsAtom as iconItemsAtom,
  startIconResourceLoading,
} from "#/features/store/iconResource.ts";
import { startThemeSync } from "#/features/store/theme.ts";
import { startUndoRedoShortcuts } from "#/features/undoRedoShortcuts.ts";

const store = getDefaultStore();
const appWideProcessStops = [
  startThemeSync(store),
  startUndoRedoShortcuts(store),
  startIconResourceLoading(store),
  startExternalPluginLoading(store),
];
import.meta.hot?.dispose(() => appWideProcessStops.forEach((stop) => stop()));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RegistryProvider
      pluginsAtom={enabledPluginsAtom}
      activeToolAtom={activeToolAtom}
      iconItemsAtom={iconItemsAtom}
    >
      <App />
    </RegistryProvider>
  </StrictMode>,
);
