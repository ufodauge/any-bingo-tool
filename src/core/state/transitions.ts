// イベントに応じた状態の書き換え (scope にもとづくリセットと、色の削除に伴う番号の付け替え)
//
// 機能ごとの名指しのリセットをやめ、各状態が宣言した scope と remapPalette を見て core がまとめて処理する。
// 純関数にして、atom や React を使わずに表で検証できるようにしている
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import type { ErasedPlugin } from "../plugin/definePlugin.ts";
import type { Scope } from "./spec.ts";
import type { GameStatus } from "./status.ts";

export type ResetEvent =
  | {
      /** シード変更 (boardIndex を省くと共通シード = 全ボード) */
      kind: "reseed";
      boardIndex?: number;
      /** 有効なレイアウトがシードで分割を変えるか (random 系) */
      layoutSeedDependent: boolean;
    }
  | {
      /** 盤サイズ・レイアウトの変更 */
      kind: "layout";
    };

/** scope × イベントの表。true のレイヤーをリセットする */
export const shouldReset = (
  scope: Scope,
  event: ResetEvent,
  keepRoundOnReseed: boolean,
): boolean => {
  if (event.kind === "reseed") {
    switch (scope) {
      case "round":
        return !keepRoundOnReseed;
      case "tiles":
        return event.layoutSeedDependent;
      case "lattice":
      case "persistent":
        return false;
    }
  }
  return scope !== "persistent";
};

/** status を書き換えずに、リセット後の状態を返す */
export const resetSections = (
  status: GameStatus,
  event: ResetEvent,
  plugins: readonly ErasedPlugin[],
): GameStatus => {
  const boardIndex = event.kind === "reseed" ? event.boardIndex : undefined;
  const sections = { ...status.sections };
  for (const { tag, state } of plugins) {
    if (
      tag === undefined ||
      state === undefined ||
      !shouldReset(state.scope, event, status.core.keepRoundOnReseed)
    ) {
      continue;
    }
    const current = sections[tag] ?? state.empty();
    sections[tag] = state.reset ? state.reset(current, boardIndex) : state.empty();
  }
  return { ...status, sections };
};

/** パレットの index 番目の色を消し、パレット番号を持つ全ての状態へ番号の付け替えを掛ける */
export const removePaletteColor = (
  status: GameStatus,
  index: number,
  plugins: readonly ErasedPlugin[],
): GameStatus => {
  // 状態の値は 1 始まり (0 = なし)。消した色は 0 に戻し、後ろの色の番号を 1 つ詰める
  const removed = index + 1;
  const map = (value: number): number =>
    value === removed ? 0 : value > removed ? value - 1 : value;

  const sections = { ...status.sections };
  for (const { tag, state } of plugins) {
    if (tag === undefined || state?.remapPalette === undefined) continue;
    sections[tag] = state.remapPalette(sections[tag] ?? state.empty(), map);
  }
  return {
    core: { ...status.core, palette: status.core.palette.toSpliced(index, 1) },
    sections,
  };
};
