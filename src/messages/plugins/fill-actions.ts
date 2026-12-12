export const fillActionsMessages = {
  label: "塗るメニュー",
  section: "塗る",
  run: "塗る",
  unpainted: "未塗り",
  swatch: (index: number) => `${index}`,
  targets: {
    label: "塗るマス",
    self: "このマスのみ",
    neighbors: "上下左右のマス",
    random: "ランダムに選んだマス",
  },
  overwrite: "塗り済みも塗り替える",
  count: "マスの数",
} as const;
