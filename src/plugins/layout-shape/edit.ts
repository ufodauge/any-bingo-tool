// ツール shape.edit の書き込み。クリックで単位マスの有無を切り替え、ドラッグでなぞったマスを同じ値にする
import type { AtomStore, Plugin } from "../../core/plugin/definePlugin.ts";
import { setPresent, type ShapeState } from "./shape.ts";

// ドラッグで塗る値。最初のマスを切り替えた後の値にそろえ、なぞった先のマスが逆向きに切り替わらないようにする
// (消すマスから始めたドラッグで、欠けたマスが復活してしまうのを避ける)。ドラッグは 1 つずつなのでモジュールで持つ
let dragValue: 0 | 1 = 0;

/**
 * 単位マス u を編集する。down は押したマスを切り替えてその値を覚え、drag-enter は覚えた値にする。
 * 状態は盤ごとではなく 1 つ (全ボードで同じ外形)。down から pointerup までの undo 1 件は core がまとめる
 */
export const editUnit = (
  store: AtomStore,
  plugin: Plugin<ShapeState>,
  u: number,
  kind: "down" | "drag-enter",
): void => {
  const state = store.get(plugin.stateAtom);
  if (kind === "down") {
    dragValue = state.present[u] ? 0 : 1;
  }
  const next = setPresent(state, u, dragValue);
  if (next !== state) {
    store.set(plugin.stateAtom, next);
  }
};
