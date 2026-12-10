import { Dices } from "lucide-react";
import { definePlugin } from "../../core/plugin/definePlugin";
import { layoutRandomRectsDef } from "./def";

export { cellSizeModeOf, withCellSizeMode, type CellSizeMode } from "./cellSizeMode";
export type { RandomRectsOptions } from "./def";

export const layoutRandomRectsPlugin = definePlugin({ ...layoutRandomRectsDef, Icon: Dices });
