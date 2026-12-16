export const fillActionsMessages = {
  label: "塗るメニュー",
  section: "塗る",
  run: "塗る",
  unpainted: "未塗り",
  colorNumber: (index: number) => `${index}`,
  targetsLabel: "塗るマス",
  targetSelf: "このマスのみ",
  targetNeighbors: "上下左右のマス",
  targetRandom: "ランダムに選んだマス",
  overwrite: "塗り済みも塗り替える",
  count: "マスの数",
} as const;
