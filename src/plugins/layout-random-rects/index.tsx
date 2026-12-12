import { Dices } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { layoutRandomRectsDef } from "#/plugins/layout-random-rects/def.ts";

export const layoutRandomRectsPlugin = definePlugin({ ...layoutRandomRectsDef, Icon: Dices });
