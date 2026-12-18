export const ruleMessages = {
  label: "ルール",
  none: "なし",
  fit: "設定を合わせる",
  blocked: "条件を満たしていない",
  missingPort: (port: string) => `${port} を出す機能が必要`,
  conditions: {
    boardCount: (count: number) => `盤面 ${count} 枚`,
    boardSize: (sizes: readonly number[]) => `マス目 ${sizes.join(" / ")}`,
    boardSizeAtLeast: (min: number) => `マス目 ${min} 以上`,
    unitCells: "1 マスずつのマス",
    teamCount: (count: number) => `チーム ${count}`,
    perBoardSeed: "盤面ごとのシード",
    emptyContents: "中身なし",
  },
} as const;
