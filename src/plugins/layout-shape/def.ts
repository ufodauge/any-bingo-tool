// 外形 mask (不揃いな外形の盤)。存在する単位マスがそれぞれ 1x1 のタイルになる
//
// セクション本体 (tag 3):
//   byte   (幅 - 1) << 4 | (高さ - 1)。幅・高さはどちらも 3..9
//   bits   幅 * 高さ個の 1 bit (1=有効, 0=欠け)。単位マス id (x + y * 幅) の順に下位 bit から詰め、
//          ceil(幅 * 高さ / 8) byte。余りの bit は 0 (9x9 で本体は 1 + 11 = 12 byte)
//   既定値は 7x7 の全マス有効 (core の既定の boardSize と同じ)。既定値のときはセクションごと書かない。
//   有効なマスが 1 つも無い・幅や高さが範囲外のものは不正で、読み込みではセクションごと既定値に戻す
//   状態は盤ごとではなく 1 つで、全ボードが同じ外形を使う
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "../../core/state/limits.ts";
import type { StateSpec } from "../../core/state/spec.ts";
import { countPresent, fullShape, type ShapeState } from "./shape.ts";

const emptyShape: ShapeState = fullShape(7, 7);

const sizeSchema = vb.pipe(
  vb.number(),
  vb.safeInteger(),
  vb.minValue(SHAPE_SIZE_MIN),
  vb.maxValue(SHAPE_SIZE_MAX),
);

const schema = vb.pipe(
  vb.object({
    width: sizeSchema,
    height: sizeSchema,
    present: vb.array(vb.picklist([0, 1])),
  }),
  vb.check(
    ({ width, height, present }) => present.length === width * height,
    "present length does not match width * height",
  ),
  vb.check(({ present }) => countPresent(present) > 0, "no unit is present"),
);

const state: StateSpec<ShapeState> = {
  schema,
  empty: () => emptyShape,
  encode: ({ width, height, present }, w) => {
    w.byte(((width - 1) << 4) | (height - 1));
    w.bits(present, 1);
  },
  decode: (r) => {
    const head = r.byte("shape size");
    const width = (head >> 4) + 1;
    const height = (head & 0b1111) + 1;
    if (
      width < SHAPE_SIZE_MIN ||
      width > SHAPE_SIZE_MAX ||
      height < SHAPE_SIZE_MIN ||
      height > SHAPE_SIZE_MAX
    ) {
      throw new Error(`Invalid shape size: ${width}x${height}`);
    }
    const present = r.bits(width * height, 1, "shape present");
    if (countPresent(present) === 0) {
      throw new Error("Shape has no present unit");
    }
    return { width, height, present };
  },
  // 盤とは独立した設定。外形の編集 (present) はもちろん、シードを変えても残す。
  // 幅・高さを変えたときの lattice / tiles / round のリセットは、設定の操作側が layout イベントで行う
  scope: "persistent",
};

export const layoutShapeDef: PluginDef<ShapeState> = {
  id: "layout-shape",
  tag: 3,
  label: "自由な形",
  state,
  layout: {
    id: "layout-shape",
    label: "自由な形",
    // タイルは外形だけで決まり、シードには関係なくラスタ順に並ぶ
    seedDependent: false,
    lattice: ({ options }) => ({ width: options.width, height: options.height }),
    compute: ({ options }) => {
      const { width, height } = options;
      const present = new Uint8Array(width * height);
      const rects = [];
      for (let u = 0; u < width * height; u++) {
        if (options.present[u]) {
          present[u] = 1;
          rects.push({ x: u % width, y: Math.floor(u / width), width: 1, height: 1 });
        }
      }
      // 中身は存在するマスの数だけ抽選する (grid / random 系の size² 固定とは違う)
      return { lattice: { width, height }, present, rects, contentSlots: rects.length };
    },
  },
};
