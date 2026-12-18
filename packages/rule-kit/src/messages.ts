export type PlaceShare = { readonly subject: string; readonly limit: number };

export const ruleKitMessages = {
  blockObstacles: "お邪魔のマスを塗らせない",
  declareWinner: (team: number) => `チーム ${team} を勝ちにする`,
  placementsLeft: (team: number) => `チーム ${team} の残り (置けるマス)`,
  guide: "進め方",
  declareWinnerStep: "勝利チームを選択",
  teamSubject: (team: number) => `チーム ${team} が`,
  roleSubject: (role: "winner" | "loser") => (role === "winner" ? "勝利チームが" : "敗北チームが"),
  placeStep: (shares: readonly PlaceShare[]) =>
    `${shares.map(({ subject, limit }) => `${subject} ${limit} マス`).join("、")}置く`,
  confirmStep: "置いたマスを確定する",
  newGame: "最初からやり直す",
  confirmDraft: "置いたマスを確定",
  colorOwner: (color: number, team: number) => (team === 0 ? `-` : `色 ${color}: チーム ${team}`),
} as const;
