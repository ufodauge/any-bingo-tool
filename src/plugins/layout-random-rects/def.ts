// 可変サイズのマス (random-square / random)
//
// セクション本体 (tag 2):
//   byte   squareOnly (0=形状・サイズ制限なし, 1=正方形のみ)
//   既定値は 1 (正方形のみ)。既定値のときはセクションごと書かない
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import type { StateSpec } from "../../core/state/spec.ts";
import { placeRandomRects } from "../../libs/placeRects.ts";

export type RandomRectsOptions = { squareOnly: boolean };

const emptyOptions: RandomRectsOptions = { squareOnly: true };

const state: StateSpec<RandomRectsOptions> = {
  schema: vb.object({ squareOnly: vb.boolean() }),
  empty: () => emptyOptions,
  encode: ({ squareOnly }, w) => w.byte(squareOnly ? 1 : 0),
  decode: (r) => {
    const v = r.byte("squareOnly");
    if (v > 1) {
      throw new Error(`Invalid squareOnly: ${v}`);
    }
    return { squareOnly: v === 1 };
  },
  // 盤とは独立した設定。シードや盤サイズを変えても残す
  scope: "persistent",
};

export const layoutRandomRectsDef: PluginDef<RandomRectsOptions> = {
  id: "layout-random-rects",
  tag: 2,
  label: "可変サイズのマス",
  state,
  layout: {
    id: "layout-random-rects",
    label: "大きさがランダム",
    // シードを変えると分割が変わる
    seedDependent: true,
    lattice: ({ size }) => ({ width: size, height: size }),
    compute: ({ options, size, rng }) => {
      const rects = placeRandomRects(size, options.squareOnly, rng);
      const present = new Uint8Array(size * size);
      for (const { x, y, width, height } of rects) {
        for (let dy = 0; dy < height; dy++) {
          for (let dx = 0; dx < width; dx++) present[x + dx + (y + dy) * size] = 1;
        }
      }
      return {
        lattice: { width: size, height: size },
        present,
        rects,
        // 中身は size² 個を抽選し、先頭から配置数ぶんだけ使う (既存の盤面を変えないため)
        contentSlots: size * size,
      };
    },
  },
};
