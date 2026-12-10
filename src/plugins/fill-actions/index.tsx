import { definePlugin } from "../../core/plugin/definePlugin";
import { FillMenuSection } from "./FillMenuSection";

// 塗りに対する操作だけを足すプラグイン。状態も tag も持たない (状態は fill のもの)
export const fillActionsPlugin = definePlugin({
  id: "fill-actions",
  label: "塗るメニュー",
  CellMenuSection: FillMenuSection,
});
