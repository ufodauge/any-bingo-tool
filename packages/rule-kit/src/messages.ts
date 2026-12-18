export type PlaceShare = { readonly subject: string; readonly limit: number };

export const ruleKitMessages = {
  enforcement: "強制",
  enforcementHint: "表示だけ",
  enforcementBlock: "拒む",
  declareWinner: (team: number) => `チーム ${team} の勝ち`,
  placementsLeft: (team: number) => `チーム ${team} の残り`,
  guide: "進め方",
  declareWinnerStep: "勝利チームを選択",
  teamSubject: (team: number) => `チーム ${team} が`,
  roleSubject: (role: "winner" | "loser") => (role === "winner" ? "勝利チームが" : "敗北チームが"),
  placeStep: (shares: readonly PlaceShare[]) =>
    `${shares.map(({ subject, limit }) => `${subject} ${limit} マス`).join("、")}置く`,
  confirmStep: "置いたマスを確定する",
  newGame: "新しいゲーム",
  confirmDraft: "確定",
  colorOwner: (color: number, team: number) => (team === 0 ? `-` : `色 ${color}: チーム ${team}`),
} as const;
