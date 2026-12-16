export const shapesMessages = {
  label: "形づくり",
  placeTool: "置く",
  score: "得点",
  champion: (team: number) => `チーム ${team} の優勝`,
  finish: "決着",
  pickObstacle: "消すお邪魔を選ぶ",
  resetBoard: (team: number) => `チーム ${team} のリセット権で並べ直す`,
  grantReset: (team: number) => `チーム ${team} にリセット権を渡す`,
} as const;
