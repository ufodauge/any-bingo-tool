import type { ShapeId } from "#/shapes.ts";

export const shapesMessages = {
  label: "形づくり",
  placeTool: "置く",
  score: "得点",
  champion: (team: number) => `チーム ${team} の優勝`,
  finish: "決着",
  pickObstacle: "消すお邪魔を選ぶ",
  resetBoard: (team: number) => `チーム ${team} のリセット権で並べ直す`,
  grantReset: (team: number) => `チーム ${team} にリセット権を渡す`,
  shapeNames: {
    triple: "トリプル",
    cube: "キューブ",
    diamond: "ダイヤ",
    plus: "プラス",
    line: "ライン",
    hold: "ホールド",
  } satisfies Record<ShapeId, string>,
  nameList: (names: readonly string[]) => names.join("・"),
  handout: {
    tableHeader: ["形", "名前", "点", "効果"],
    effects: {
      triple: "なし",
      cube: "自陣のお邪魔を 1 つ選んで消す",
      diamond: "中央と同じ位置の相手の盤面に、お邪魔を置く (塗られていたら置かない)",
      plus: (takes: number) => `自陣の空きマスからランダムに ${takes} マス取る`,
      line: "自陣のお邪魔をすべて消す",
      hold: "中央のマスが無敵になる",
    },
  },
} as const;
