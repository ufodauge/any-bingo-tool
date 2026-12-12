import { EyeOff } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { decorateConceal } from "#/plugins/conceal/decorate.ts";
import { concealDef } from "#/plugins/conceal/def.ts";
import { ConcealSettings } from "#/plugins/conceal/Settings.tsx";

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
