const portNames: Readonly<Record<string, string>> = {
  board: "盤面",
  icons: "アイコン",
  occupancy: "マスの使用状況",
  teams: "チーム",
  "tile-color": "塗り",
};

export const ruleMessages = {
  label: "ルール",
  none: "なし",
  fit: "ルールに合わせて設定を変える",
  blocked: "条件を満たしていない",
  portNames,
  missingPort: (port: string) => `${portNames[port] ?? port}の機能`,
  conditions: {
    boardCount: (count: number) => `盤面 ${count} 枚`,
    boardSize: (sizes: readonly number[]) => `マス目 ${sizes.join(" / ")}`,
    boardSizeAtLeast: (min: number) => `マス目 ${min} 以上`,
    unitCells: "大きさがそろったマス",
    teamCount: (count: number) => `チーム ${count}`,
    perBoardSeed: "盤面ごとに別のシード",
    emptyContents: "アイコンなしで始める",
  },
} as const;
