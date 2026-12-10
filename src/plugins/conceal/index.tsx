import { EyeOff } from "lucide-react";
import { definePlugin } from "../../core/plugin/definePlugin";
import { decorateConceal } from "./decorate";
import { concealDef } from "./def";
import { ConcealSettings } from "./Settings";

export { CONCEALED_COLOR } from "./decorate";

const AFTER_FILL_DECORATED = 10;

export const concealPlugin = definePlugin({
  ...concealDef,
  Icon: EyeOff,
  decorateTile: decorateConceal,
  decorateOrder: AFTER_FILL_DECORATED,
  panels: {
    Settings: () => <ConcealSettings plugin={concealPlugin} />,
    settingsGroup: "marker",
  },
});
