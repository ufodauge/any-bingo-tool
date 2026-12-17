import type { Enforcement } from "@any-bingo/rule-kit/enforcement.ts";

import type { ShapeId } from "#/shapes.ts";

export const shapesMessages = {
  label: "形づくり",
  placeTool: "置く",
  score: "得点",
  champion: (team: number) => `チーム ${team} の優勝`,
  finish: "決着",
  pickObstacle: "消すお邪魔を選ぶ",
  resetBoard: (team: number) => `チーム ${team} のリセット権で並べ直す`,
  grantReset: (team: number) => `チーム ${team} にリセット権を渡す`,
  shapeNames: {
    triple: "トリプル",
    cube: "キューブ",
    diamond: "ダイヤ",
    plus: "プラス",
    line: "ライン",
    hold: "ホールド",
  } satisfies Record<ShapeId, string>,
  handout: {
    goal: (winScore: number) =>
      `チームごとの盤面にマスを置いて形を作り、点を集める。先に ${winScore} 点に届いたチームの勝ち。`,
    board: (size: number, sizeMin: number) =>
      `盤面は 2 枚で、1 枚目がチーム 1、2 枚目がチーム 2。${sizeMin} × ${sizeMin} 以上の正方形のマス目で、今は ${size} × ${size}。`,
    teams: "チームは 2 つ。色の持ち主は次のとおり。",
    flow: "1 ラウンドは次の順に進む。今の段は帯と同じく強調される。",
    flowEnd:
      "確定すると、勝者、敗者の順に、できた形の得点と効果が処理される。キューブの効果で選ぶ段が出たら、帯がその段になる。",
    placing:
      "勝者は 2 マス、敗者は 1 マスを、それぞれ自分のチームの盤面の空きマスに置く。両方を置いてから、1 回で確定する。",
    obstacle: "お邪魔のマスには置けない。置けるマスには破線の輪が出る。",
    marks: (enforcement: Enforcement) =>
      ({
        hint: "ペイントなどほかの道具では、お邪魔のマスにも塗れるが、印が付く。",
        block: "ペイントなどほかの道具でも、お邪魔のマスには塗れない。",
      })[enforcement],
    tableHeader: ["形", "名前", "点", "効果"],
    effects: {
      triple: "なし",
      cube: "自陣のお邪魔を 1 つ選んで消す",
      diamond: "中央と同じ位置の相手の盤面に、お邪魔を置く (塗られていたら置かない)",
      plus: (takes: number) => `自陣の空きマスからランダムに ${takes} マス取る`,
      line: "自陣のお邪魔をすべて消す",
      hold: "中央のマスが無敵になる",
    },
    rotated: (names: readonly string[]) =>
      `回した形も数える形: ${names.join("・")}。それ以外は図の向きだけ。`,
    countOnce:
      "形を数えるのは、できたときの 1 回だけ。形に使ったマスは消える。1 マスを 2 つの形で共有してもよい。",
    plusChain: "プラスで取ったマスでできた形は、同じ処理の中で数える。",
    invincible:
      "無敵のマスは消えず、ほかの形の一部として何度でも使える。無敵のマスだけでできた形は数えない。",
    vacancy:
      "図の空きには、お邪魔のマスも空きとして数える。ただしダイヤの空きは、お邪魔を空きとして数えない。",
    order:
      "処理は、すべての形の得点を数えてから、効果を次の順で適用する: 選ぶお邪魔の消滅、お邪魔の全除去、相手へのお邪魔、ランダムに取る。",
    random: "ランダムは盤面の乱数の種から決まるので、元に戻してやり直しても同じ結果になる。",
    reset: (resetScore: number) =>
      `${resetScore} 点以上のチームが出たら、点の低いチームが、両方の盤面のリセット権を 1 回ずつ得る。リセットは、マスの状態を残したまま、アイコンの配置を並べ直す。`,
    ending: (winScore: number) =>
      `${winScore} 点に届いたチームの優勝で終わる。同じラウンドで両チームが届いたときは、先に処理された勝者側が優勝になる。`,
    gmPick: "キューブの効果では、帯が選択待ちになる。そのチームの盤面のお邪魔のマスを押して選ぶ。",
    gmReset:
      "リセット権は、盤面の見出しのボタンで使う。同点で届いたときは、リセット権を渡すチームを GM が選ぶ。",
  },
} as const;
