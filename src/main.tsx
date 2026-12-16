import { getDefaultStore } from "jotai";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "#/styles/index.css";
import { App } from "#/App.tsx";
import { startGuideHotkeys } from "#/features/guideHotkeys.ts";
import { startExternalPluginLoading } from "#/features/store/externalPlugins.ts";
import { startIconResourceLoading } from "#/features/store/iconResource.ts";
import { startThemeSync } from "#/features/store/theme.ts";
import { startUndoRedoShortcuts } from "#/features/undoRedoShortcuts.ts";

const store = getDefaultStore();
const appWideProcessStops = [
  startThemeSync(store),
  startUndoRedoShortcuts(store),
  startGuideHotkeys(store),
  startIconResourceLoading(store),
  startExternalPluginLoading(store),
];
import.meta.hot?.dispose(() => appWideProcessStops.forEach((stop) => stop()));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
