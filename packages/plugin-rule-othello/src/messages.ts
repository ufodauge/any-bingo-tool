import type { Enforcement } from "@any-bingo/rule-kit/enforcement.ts";

const SIZES_JOINER = "・";

export const othelloMessages = {
  label: "オセロ風",
  placeTool: "置くマスを選ぶ",
  noPlacementsLeft: "置けるマスがなく、終わり",
  handout: {
    goal: "勝者と敗者が交互にマスを置き、相手のマスを挟んで自分の色に返していく。置けるマスがなくなったら終わり。",
    board: (size: number, sizes: readonly number[]) =>
      `盤面は 1 枚。大きさは ${sizes.join(SIZES_JOINER)} のどれかで、今は ${size} × ${size}。`,
    teams: "チームは 2 つ。色の持ち主は次のとおり。",
    flow: "1 ターンは次の順に進む。今の段は帯と同じく強調される。",
    flowEnd: "確定のたびに、置いたマスが塗られ、挟まれた相手のマスが返る。",
    vacantOnly: "空いているマスだけに置ける。",
    firstTurn: "最初のターンは、中央の 3 × 3 に触れているマスだけ。",
    laterTurns:
      "2 ターン目からは、確定して塗られたマス (どちらのチームの色でもよい) に 8 方向で隣り合うマスだけ。同じターンに置いただけで確定していないマスは、隣り合うとは数えない。",
    bigTiles: "大きさの違うマスは、外形が接していれば隣り合うとみなす。",
    marks: (enforcement: Enforcement) =>
      ({
        hint: "置けるマスには破線の輪が出る。置けないマスは薄く表示されるが、押せば置ける。",
        block: "置けるマスには破線の輪が出る。置けないマスは灰色になり、押しても置けない。",
      })[enforcement],
    flipping:
      "置いたマスから 8 方向に、相手のマスを挟んだら、挟まれたマスを置いたチームの色に返す。",
    flippingSimultaneous: "勝者の 2 マスは、置いた後の盤面でまとめて判定する。",
    flippingBigTiles:
      "大きさの違うマスは、塗られた範囲を 1 × 1 のマスの集まりとみなして判定し、一部でも挟まれたらそのマス全体を返す。",
    ending:
      "置けるマスがなくなったら終わり。帯の最後の段に終わりが出る。色ごとのマスの数 (集計) を見て、勝敗を決める。",
  },
} as const;
