export const fillActionsMessages = {
  label: "メニュー",
  paintColor: "塗る色",
  run: "この条件で塗る",
  unpainted: "未塗り",
  colorNumber: (index: number) => `色 ${index}`,
  targetsLabel: "塗るマス",
  targetSelf: "このマスのみ",
  targetNeighbors: "このマスの上下左右",
  targetRandom: "ランダムに選んだマス",
  overwrite: "ペイント済みも塗り替える",
  count: "塗るマスの数",
} as const;
