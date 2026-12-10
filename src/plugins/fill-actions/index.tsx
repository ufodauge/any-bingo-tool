import { MousePointerClick } from "lucide-react";
import { definePlugin } from "../../core/plugin/definePlugin";
import { FillMenuSection } from "./FillMenuSection";

export const fillActionsPlugin = definePlugin({
  id: "fill-actions",
  label: "塗るメニュー",
  Icon: MousePointerClick,
  requires: ["fill"],
  CellMenuSection: FillMenuSection,
});
