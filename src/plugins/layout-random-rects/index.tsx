import { definePlugin } from "../../core/plugin/definePlugin";
import { layoutRandomRectsDef } from "./def";

export { cellSizeModeOf, withCellSizeMode, type CellSizeMode } from "./cellSizeMode";
export type { RandomRectsOptions } from "./def";

// 設定 (マスの配置の選択) は 3 つのレイアウトにまたがるので、features/settings/LayoutModeSelector が持つ
export const layoutRandomRectsPlugin = definePlugin(layoutRandomRectsDef);
