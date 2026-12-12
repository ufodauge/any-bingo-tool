import { Grid2x2 } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { layoutGridDef } from "#/plugins/layout-grid/def.ts";

export const layoutGridPlugin = definePlugin({ ...layoutGridDef, Icon: Grid2x2 });
