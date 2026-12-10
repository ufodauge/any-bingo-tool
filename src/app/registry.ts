// 画面で使うプラグインの並び
//
// core は plugins / app を import できないので、この並びを React context (RegistryProvider) で渡す。
// プラグインは静的で、実行時には読み込まない。
// codec・レイアウトの解決は node からも読める codecRegistry.ts に分けてあり、ここから再公開する。
// 並び順は意味を持つ: ツールの先頭 (fill.cycle) が既定のツール (forLayout のツールは collectTools が末尾に回す)、⋯ メニューのセクションと
// decorateTile (decorateOrder が同じとき) はこの順に適用される
import { assertUniquePlugins, erasePlugin, type ErasedPlugin } from "../core/plugin/definePlugin";
import { concealPlugin } from "../plugins/conceal";
import { customPointsPlugin } from "../plugins/custom-points";
import { fillPlugin } from "../plugins/fill";
import { fillActionsPlugin } from "../plugins/fill-actions";
import { layoutGridPlugin } from "../plugins/layout-grid";
import { layoutRandomRectsPlugin } from "../plugins/layout-random-rects";
import { layoutShapePlugin } from "../plugins/layout-shape";
import { outlinePlugin } from "../plugins/outline";
import { piecesPlugin } from "../plugins/pieces";
import { scorePlugin } from "../plugins/score";
import { wallsPlugin } from "../plugins/walls";

export {
  defaultGameStatus,
  findLayoutPlugin,
  gameStatusCodec,
  layoutPlugins,
  resolveLayout,
} from "./codecRegistry";
export {
  concealPlugin,
  customPointsPlugin,
  fillActionsPlugin,
  fillPlugin,
  layoutGridPlugin,
  layoutRandomRectsPlugin,
  layoutShapePlugin,
  outlinePlugin,
  piecesPlugin,
  scorePlugin,
  wallsPlugin,
};

export const plugins: readonly ErasedPlugin[] = [
  erasePlugin(layoutGridPlugin),
  erasePlugin(layoutRandomRectsPlugin),
  erasePlugin(layoutShapePlugin),
  erasePlugin(fillPlugin),
  erasePlugin(fillActionsPlugin),
  erasePlugin(concealPlugin),
  erasePlugin(scorePlugin),
  erasePlugin(customPointsPlugin),
  // tag の昇順に並べる (codecRegistry と同じ並びにする)。⋯ メニューでは塗るメニューの後ろに出る
  erasePlugin(outlinePlugin),
  erasePlugin(wallsPlugin),
  erasePlugin(piecesPlugin),
];

assertUniquePlugins(plugins);
