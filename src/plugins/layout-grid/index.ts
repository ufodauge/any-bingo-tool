import { Grid2x2 } from "lucide-react";
import { definePlugin } from "../../core/plugin/definePlugin";
import { layoutGridDef } from "./def";

export const layoutGridPlugin = definePlugin({ ...layoutGridDef, Icon: Grid2x2 });
