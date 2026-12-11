import { Dices } from "lucide-react";
import { definePlugin } from "../../core/plugin/definePlugin";
import { layoutRandomRectsDef } from "./def";

export const layoutRandomRectsPlugin = definePlugin({ ...layoutRandomRectsDef, Icon: Dices });
