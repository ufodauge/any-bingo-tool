export const ruleKitMessages = {
  enforcement: "強制",
  enforcementHint: "表示だけ",
  enforcementBlock: "拒む",
  declareWinner: (team: number) => `チーム ${team} の勝ち`,
  placementsLeft: (team: number) => `チーム ${team} の残り`,
  confirmDraft: "確定",
  discardDraft: "下書きを消す",
} as const;
