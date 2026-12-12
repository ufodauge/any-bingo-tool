import { MousePointerClick } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { FillMenuSection } from "#/plugins/fill-actions/FillMenuSection.tsx";

export const fillActionsPlugin = definePlugin({
  id: "fill-actions",
  label: "塗るメニュー",
  enabledByDefault: true,
  Icon: MousePointerClick,
  requires: ["fill"],
  CellMenuSection: FillMenuSection,
});
