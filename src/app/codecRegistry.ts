// URL の codec と、レイアウトの解決に必要なプラグインの定義 (id・tag・state・layout)
//
// 画面に関わる寄与 (decorateTile・tools・panels など) は含めない。codec と migrateLegacy は
// node (scripts/game-status-binary) からも読み込まれるので、tsx を import するプラグインの
// index.tsx を経由せず、各プラグインの def.ts だけから組む。画面側の registry.ts が同じ並びで
// プラグインを組み、registry.test.ts が tag と id の並びの一致を確かめる。
// node から直接読み込まれるので import には拡張子を付ける
import { assertUniquePlugins, eraseDef, type ErasedPlugin } from "../core/plugin/definePlugin.ts";
import { createGameStatusCodec } from "../core/state/codec.ts";
import { createDefaultGameStatus, type GameStatus } from "../core/state/status.ts";
import type { Lattice } from "../core/topology/topology.ts";
import { concealDef } from "../plugins/conceal/def.ts";
import { customPointsDef } from "../plugins/custom-points/def.ts";
import { fillDef } from "../plugins/fill/def.ts";
import { layoutGridDef } from "../plugins/layout-grid/def.ts";
import { layoutRandomRectsDef } from "../plugins/layout-random-rects/def.ts";
import { layoutShapeDef } from "../plugins/layout-shape/def.ts";
import { outlineDef } from "../plugins/outline/def.ts";
import { piecesDef } from "../plugins/pieces/def.ts";
import { scoreDef } from "../plugins/score/def.ts";
import { wallsDef } from "../plugins/walls/def.ts";

// tag の昇順に並べる (URL のセクションの順と合わせる)
export const codecPlugins: readonly ErasedPlugin[] = [
  eraseDef(layoutGridDef),
  eraseDef(layoutRandomRectsDef),
  eraseDef(layoutShapeDef),
  eraseDef(fillDef),
  eraseDef(concealDef),
  eraseDef(scoreDef),
  eraseDef(customPointsDef),
  eraseDef(outlineDef),
  eraseDef(wallsDef),
  eraseDef(piecesDef),
];

// tag の重複は URL の解釈を曖昧にするので、起動時 (このモジュールの読み込み時) に弾く
assertUniquePlugins(codecPlugins);

export const layoutPlugins = codecPlugins.filter((p) => p.layout !== undefined);

export const defaultGameStatus: GameStatus = createDefaultGameStatus(layoutGridDef.tag!);

export const gameStatusCodec = createGameStatusCodec(codecPlugins);

/** 知らない layoutTag は通常配置に戻す */
export const findLayoutPlugin = (layoutTag: number): ErasedPlugin =>
  layoutPlugins.find((p) => p.tag === layoutTag) ?? eraseDef(layoutGridDef);

/** いまの格子の大きさ。配置は計算せず、レイアウトの設定だけから求める */
export const latticeOf = (status: GameStatus): Lattice => {
  const { layout, options } = resolveLayout(status);
  return layout.lattice({ options, size: status.core.boardSize });
};

/** 有効なレイアウトプラグインとそのオプション */
export const resolveLayout = (status: GameStatus) => {
  const plugin = findLayoutPlugin(status.core.layoutTag);
  const options = status.sections[plugin.tag!] ?? plugin.state?.empty();
  return { plugin, layout: plugin.layout!, options };
};
