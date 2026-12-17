export type PlaceShare = { readonly subject: string; readonly limit: number };

export const ruleKitMessages = {
  enforcement: "強制",
  enforcementHint: "表示だけ",
  enforcementBlock: "拒む",
  declareWinner: (team: number) => `チーム ${team} の勝ち`,
  placementsLeft: (team: number) => `チーム ${team} の残り`,
  guide: "進め方",
  declareWinnerStep: "勝った方のチームを選ぶ",
  teamSubject: (team: number) => `チーム ${team} が`,
  roleSubject: (role: "winner" | "loser") => (role === "winner" ? "勝者が" : "敗者が"),
  placeStep: (shares: readonly PlaceShare[]) =>
    `${shares.map(({ subject, limit }) => `${subject} ${limit} マス`).join("、")}置く`,
  confirmStep: "置いたマスを確定する",
  newGame: "新しいゲーム",
  confirmDraft: "確定",
  handoutHeadings: {
    goal: "目的",
    setup: "準備",
    flow: "1 ラウンドの流れ",
    placement: "置ける場所",
    scoring: "得点と効果",
    ending: "終わり方",
    gm: "GM がすること",
  },
  colorOwner: (color: number, team: number) =>
    team === 0 ? `色 ${color}: どのチームでもない` : `色 ${color}: チーム ${team}`,
  gmDeclareWinner: "外部のゲームの勝敗が出たら、勝ったチームの「勝ち」のボタン (帯の右端) を押す。",
  gmConfirm:
    "置いたマスを確かめて、「確定」を押す。Enter キーでもよい。置ける数を使い切る前でも確定できる。",
  gmUndoDraft:
    "下書きは、そのマスをもう一度押すと外れる。まとめて取り消すときは「元に戻す」を使う。",
  gmOverride:
    "手直しが要るときは、ペイントなどほかの道具を選ぶ。選んだ道具が、置く道具より優先される。",
  gmNewGame: "終わったら、帯の「新しいゲーム」で盤面を空に戻せる。「元に戻す」で戻すこともできる。",
} as const;
