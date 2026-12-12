export const boardMessages = {
  cellMenu: "マスのメニュー",
  cellImageAlt: (tileIndex: number) => `cell-${tileIndex}`,
  hiddenTileCount: (count: number) => `+${count}`,
  scale: "盤面の倍率",
  percent: (value: number) => `${value}%`,
} as const;
