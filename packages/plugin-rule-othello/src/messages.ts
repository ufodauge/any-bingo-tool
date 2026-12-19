export const othelloMessages = {
  label: "オセロ",
  placeTool: "置くマスを選ぶ",
  noPlacementsLeft: "置けるマスがない",
  sizeList: (sizes: readonly number[]) => sizes.join("・"),
} as const;
