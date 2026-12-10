import { definePlugin } from "../../core/plugin/definePlugin";
import { decorateConceal } from "./decorate";
import { concealDef } from "./def";
import { ConcealSettings } from "./Settings";

export { CONCEALED_COLOR } from "./decorate";

export const concealPlugin = definePlugin({
  ...concealDef,
  decorateTile: decorateConceal,
  // 塗り (order 0) で色が決まったあとに、未塗りのタイルを伏せる
  decorateOrder: 10,
  panels: {
    Settings: () => <ConcealSettings plugin={concealPlugin} />,
    settingsGroup: "marker",
  },
});
