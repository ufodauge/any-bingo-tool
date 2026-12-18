export const othelloMessages = {
  label: "オセロ風",
  placeTool: "置くマスを選ぶ",
  noPlacementsLeft: "置けるマスがなく、終わり",
  sizeList: (sizes: readonly number[]) => sizes.join("・"),
} as const;
