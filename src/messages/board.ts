export const boardMessages = {
  cellMenu: "マスのメニュー",
  cellImageAlt: (tileIndex: number) => `cell-${tileIndex}`,
  hiddenTileCount: (count: number) => `+${count}`,
  scale: "表示倍率",
  percent: (value: number) => `${value}%`,
} as const;
