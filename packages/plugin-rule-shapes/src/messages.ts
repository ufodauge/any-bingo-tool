import type { EffectId } from "#/effects.ts";
import type { ShapeId } from "#/shapes.ts";

export const shapesMessages = {
  label: "タイル",
  placeTool: "置く",
  score: "得点",
  log: "記録",
  champion: (team: number) => `チーム ${team} の勝ち`,
  finish: "決着",
  pickObstacle: "消すお邪魔マスを選ぶ",
  resetBoard: (team: number) => `チーム ${team}: 自分の盤面をリセット`,
  winScore: "勝ち点",
  resetScore: "リセット点",
  shapes: "形",
  shapePointsOf: (shapeName: string) => `${shapeName}の点`,
  shapeEffectOf: (shapeName: string) => `${shapeName}の効果`,
  sameIconRounds: "同一にするラウンド数",
  sameIconCells: "同一にするマス数",
  sameIconLeft: "アイコンを同一にする",
  grantReset: (team: number) => `チーム ${team} にリセットを許す`,
  shapeNames: {
    triple: "トリプル",
    cube: "キューブ",
    diamond: "ダイヤ",
    plus: "プラス",
    line: "ライン",
    hold: "ホールド",
  } satisfies Record<ShapeId, string>,
  effectNames: {
    none: "なし",
    "pick-obstacle": "お邪魔を選んで消す",
    "clear-obstacles": "お邪魔をすべて消す",
    "place-obstacle": "お邪魔を置く",
    "take-random": "ランダムに塗る",
    invincible: "無敵",
    "same-icon": "アイコンを同一にする",
  } satisfies Record<EffectId, string>,
  nameList: (names: readonly string[]) => names.join("・"),
  handout: {
    tableHeader: ["形", "名前", "点", "効果"],
    effects: {
      none: "-",
      pickObstacle: "自陣のお邪魔マスを 1 マス消す",
      clearObstacles: "自陣のお邪魔をすべて消す",
      placeObstacle: "中央と同じ位置の相手の盤面にお邪魔マスを置く",
      takeRandom: (takes: number) => `自陣の空きマスをランダムに ${takes} マス塗る`,
      invincible: "中央のマスが無敵になる",
      sameIcon: (rounds: number) => `相手の盤面のアイコンを ${rounds} ラウンドの間同一にする`,
      sameIconCells: (cells: number, rounds: number) =>
        `相手の盤面のランダムな ${cells} マスのアイコンを ${rounds} ラウンドの間同一にする`,
    },
  },
} as const;
