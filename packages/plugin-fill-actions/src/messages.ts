export const fillActionsMessages = {
  label: "塗るメニュー",
  section: "塗る",
  run: "この条件で塗る",
  unpainted: "未塗り",
  colorNumber: (index: number) => `色 ${index}`,
  targetsLabel: "塗るマス",
  targetSelf: "このマスのみ",
  targetNeighbors: "このマスの上下左右",
  targetRandom: "ランダムに選んだマス",
  overwrite: "塗り済みも塗り替える",
  count: "塗るマスの数",
} as const;
