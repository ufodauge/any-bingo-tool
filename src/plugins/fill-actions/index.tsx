import { MousePointerClick } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { fillActionsMessages } from "#/messages/plugins/fill-actions.ts";
import { FillMenuSection } from "#/plugins/fill-actions/FillMenuSection.tsx";

export const fillActionsPlugin = definePlugin({
  id: "fill-actions",
  label: fillActionsMessages.label,
  enabledByDefault: true,
  Icon: MousePointerClick,
  requires: ["fill"],
  CellMenuSection: FillMenuSection,
});
