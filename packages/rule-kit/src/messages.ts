export const ruleKitMessages = {
  enforcement: "強制",
  enforcementHint: "表示だけ",
  enforcementBlock: "拒む",
  declareWinner: (team: number) => `チーム ${team} の勝ち`,
  placementsLeft: (team: number) => `チーム ${team} の残り`,
  guide: "進め方",
  declareWinnerStep: "勝者を選ぶ",
  placeStep: (teams: readonly number[]) => `チーム ${teams.join("・")} が置く`,
  placeStepOfRoles: (roles: readonly ("winner" | "loser")[]) =>
    roles.map((role) => (role === "winner" ? "勝者" : "敗者")).join("・") + "が置く",
  newGame: "新しいゲーム",
  confirmDraft: "確定",
  discardDraft: "下書きを消す",
} as const;
