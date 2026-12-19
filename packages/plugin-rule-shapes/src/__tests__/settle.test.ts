import { describe, expect, test } from "vite-plus/test";

import { blank, drawn, positionOf, rulesWith, shown, SIDE } from "#/__tests__/support.ts";
import { keyAt } from "#/grid.ts";
import { lowestScoringTeams } from "#/milestones.ts";
import { DEFAULT_SCORING, withResetScore, withShapePoints, withWinScore } from "#/scoring.ts";
import { resumeAfterPick, settleRound } from "#/settle.ts";
import { findShapes, type ShapeCells } from "#/shapes.ts";
import { keysOnBoard, scoreOf } from "#/state.ts";

const settleTeamOne = (rows: readonly string[], opponent: readonly string[] = [], state = {}) =>
  settleRound(rulesWith(), positionOf([rows, opponent], state), [1]);

const scoreAfter = (rows: readonly string[]) => scoreOf(settleTeamOne(rows).state, 1);

const keyOf = (x: number, y: number) => keyAt(SIDE, { x, y });

describe("トリプル", () => {
  test("斜めの 3 マスは 1 点で、使ったマスが消える", () => {
    const settled = settleTeamOne(["#", ".#", "..#"]);
    expect(scoreOf(settled.state, 1)).toBe(1);
    expect(drawn(settled, 0)).toEqual(blank());
  });

  test("もう一方の斜めも数える", () => {
    expect(scoreAfter(["..#", ".#", "#"])).toBe(1);
  });

  test("4 マスの斜めはトリプル 2 つ、5 マスなら 3 つ", () => {
    expect(scoreAfter(["#", ".#", "..#", "...#"])).toBe(2);
    expect(scoreAfter(["#", ".#", "..#", "...#", "....#"])).toBe(3);
  });

  test("相手のチームの色のマスは形に数えない", () => {
    const position = positionOf([[], ["#", ".#", "..#"]]);
    const foreign = { ...position, colors: [position.colors[1]!, position.colors[1]!] };
    expect(scoreOf(settleRound(rulesWith(), foreign, [1]).state, 1)).toBe(0);
  });
});

describe("形の周りのマス", () => {
  test("トリプルは、周りのマスが塗られていても数える", () => {
    expect(scoreAfter(["..#", ".#.", "#.#"])).toBe(1);
    expect(scoreAfter([".#.#", ".##", ".#"])).toBe(1);
  });

  test("トリプルは、周りのマスにお邪魔があっても数える", () => {
    expect(scoreAfter(["..#", ".#.", "#.x"])).toBe(1);
  });

  test("ダイヤは、四隅が塗られていても、お邪魔があっても数える", () => {
    expect(scoreAfter(["##.", "#.#", ".#."])).toBe(2);
    expect(scoreAfter(["x#.", "#.#", ".#."])).toBe(2);
  });

  test("ダイヤは、中央にお邪魔があると数えない", () => {
    expect(scoreAfter([".#.", "#x#", ".#."])).toBe(0);
  });

  test("プラスは、四隅が塗られていても数え、重なる形も一緒に数える", () => {
    expect(scoreAfter(["##.", "###", ".#."])).toBe(
      DEFAULT_SCORING.shapePoints.plus + DEFAULT_SCORING.shapePoints.cube,
    );
  });

  test("斜め 4 マスは、空きマスが満たされればトリプル 2 つ", () => {
    expect(scoreAfter(["#...", ".#..", "..#.", "...#"])).toBe(2);
  });
});

describe("キューブ", () => {
  test("2x2 は 2 点で、自陣にお邪魔が無ければ選ばせずに進む", () => {
    const settled = settleTeamOne(["##", "##"]);
    expect(scoreOf(settled.state, 1)).toBe(2);
    expect(settled.state.pending).toBeUndefined();
    expect(drawn(settled, 0)).toEqual(blank());
  });

  test("自陣にお邪魔があれば、処理を止めて選ぶのを待つ", () => {
    const settled = settleTeamOne(["##...x", "##...."]);
    expect(settled.state.pending).toMatchObject({ team: 1, effects: { picksLeft: 1 } });
    expect(drawn(settled, 0)[0]).toBe(".....x");
  });

  test("選んだお邪魔だけが消えて、続きから再開する", () => {
    const waiting = settleTeamOne(["##x..x", "##...."]);
    const resumed = resumeAfterPick(rulesWith(), waiting, 2);
    expect(resumed.state.pending).toBeUndefined();
    expect(drawn(resumed, 0)[0]).toBe(".....x");
  });

  test("候補ではないマスを選んでも何も変わらない", () => {
    const waiting = settleTeamOne(["##x..x", "##...."]);
    expect(resumeAfterPick(rulesWith(), waiting, 0)).toBe(waiting);
  });

  test("キューブが 2 つでお邪魔が 1 つなら、1 つ選んだ後の残りの選択は飛ばす", () => {
    const waiting = settleTeamOne(["##.##.", "##.##.", ".....x"]);
    expect(waiting.state.pending?.effects.picksLeft).toBe(2);
    const resumed = resumeAfterPick(rulesWith(), waiting, keyOf(5, 2));
    expect(resumed.state.pending).toBeUndefined();
    expect(keysOnBoard(resumed.state.obstacles, 0)).toEqual([]);
  });

  test("選ばせている間は、待っている相手のチームを処理しない", () => {
    const waiting = settleRound(
      rulesWith(),
      positionOf([
        ["##...x", "##"],
        ["##", "##"],
      ]),
      [1, 2],
    );
    expect(waiting.state.pending?.waiting).toEqual([2]);
    expect(scoreOf(waiting.state, 2)).toBe(0);
    const resumed = resumeAfterPick(rulesWith(), waiting, keyOf(5, 0));
    expect(scoreOf(resumed.state, 2)).toBe(2);
  });
});

describe("ダイヤ", () => {
  const ring = [".#.", "#.#", ".#."];

  test("中央が空いた菱形は 2 点で、相手の盤面の中央と同じ位置にお邪魔を置く", () => {
    const settled = settleTeamOne(ring);
    expect(scoreOf(settled.state, 1)).toBe(2);
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([keyOf(1, 1)]);
    expect(drawn(settled, 0)).toEqual(blank());
  });

  test("相手の盤面の同じ位置が塗られていたら、お邪魔を置かない", () => {
    const settled = settleTeamOne(ring, [".", ".#"]);
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([]);
  });

  test("中央にお邪魔があると、ダイヤとして数えない", () => {
    expect(scoreAfter([".#.", "#x#", ".#."])).toBe(0);
  });

  test("中央が塗られていると、ダイヤではなくプラスになる", () => {
    const settled = settleTeamOne([".#.", "###", ".#."]);
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([]);
    expect(scoreOf(settled.state, 1)).toBe(3);
  });
});

describe("プラス", () => {
  const plus = [".#.", "###", ".#."];

  test("十字は 3 点で、自陣の空きマスからランダムに 2 マス取る", () => {
    const settled = settleTeamOne(plus);
    expect(scoreOf(settled.state, 1)).toBe(3);
    expect(settled.colors[0]!.filter((color) => color === 1)).toHaveLength(2);
  });

  test("取るマスにお邪魔のマスは入らない", () => {
    const rows = [".#xxxx", "###xxx", ".#xxxx", "xxxxxx", "xxxxxx", "xxxxxx"];
    const settled = settleTeamOne(rows);
    expect(settled.colors[0]!.filter((color) => color === 1)).toHaveLength(2);
    expect(keysOnBoard(settled.state.obstacles, 0)).toHaveLength(29);
  });

  test("同じ種と状態なら、同じマスを取る", () => {
    expect(drawn(settleTeamOne(plus), 0)).toEqual(drawn(settleTeamOne(plus), 0));
  });

  test("取ったマスでできた形も、同じ処理の中で数えるので、どの種でも数え残しが出ない", () => {
    const rows = [".#.#.#", "###.#.", ".#.#.#", "#.#.#.", ".#.#.#", "#.#.#."];
    const ownsColor = (color: number) => color === 1;
    const leftovers = Array.from({ length: 20 }, (_, seed) => {
      const settled = settleRound(rulesWith(SIDE, seed), positionOf([rows, []]), [1]);
      const cells: ShapeCells = {
        side: SIDE,
        colors: settled.colors[0]!,
        obstacles: new Set(keysOnBoard(settled.state.obstacles, 0)),
        invincible: new Set(keysOnBoard(settled.state.invincible, 0)),
      };
      return findShapes(cells, ownsColor).length;
    });
    expect(leftovers.every((count) => count === 0)).toBe(true);
  });
});

describe("ライン", () => {
  test("横の 5 マスは 3 点で、自陣のお邪魔をすべて消す", () => {
    const settled = settleTeamOne(["#####x", ".....x"]);
    expect(scoreOf(settled.state, 1)).toBe(3);
    expect(keysOnBoard(settled.state.obstacles, 0)).toEqual([]);
  });

  test("縦の 5 マスも数える", () => {
    expect(scoreAfter(["#", "#", "#", "#", "#"])).toBe(3);
  });

  test("6 マスならライン 2 つで 6 点になる", () => {
    expect(scoreAfter(["######"])).toBe(6);
  });
});

describe("ホールド", () => {
  const centerKey = keyOf(1, 1);

  test("H 形は、中央のマスが無敵になり、残りは消える", () => {
    const settled = settleTeamOne(["#.#", "###", "#.#"]);
    expect(keysOnBoard(settled.state.invincible, 0)).toEqual([centerKey]);
    expect(drawn(settled, 0)).toEqual(shown(["", ".i"]));
  });

  test("H 形は、ホールドと、中の斜めのトリプル 2 つとして数える", () => {
    expect(scoreAfter(["#.#", "###", "#.#"])).toBe(
      DEFAULT_SCORING.shapePoints.hold + 2 * DEFAULT_SCORING.shapePoints.triple,
    );
  });

  test("90 度回した形も認める", () => {
    expect(keysOnBoard(settleTeamOne(["###", ".#.", "###"]).state.invincible, 0)).toEqual([
      centerKey,
    ]);
  });

  test("空きのマスがお邪魔でも、ホールドになる", () => {
    const settled = settleTeamOne(["#x#", "###", "#x#"]);
    expect(keysOnBoard(settled.state.invincible, 0)).toEqual([centerKey]);
  });

  test("空きのマスが塗られていても、ホールドになる", () => {
    expect(keysOnBoard(settleTeamOne(["###", "###", "###"]).state.invincible, 0)).toEqual([
      centerKey,
    ]);
  });

  test("無敵のマスは消えずに残り、複数の形の一部として数えられる", () => {
    const settled = settleTeamOne(["i", ".#", "..#", "...#"]);
    expect(scoreOf(settled.state, 1)).toBe(2);
    expect(drawn(settled, 0)).toEqual(shown(["i"]));
  });

  test("無敵のマスだけでできた形は、数えない", () => {
    expect(scoreAfter(["i", ".i", "..i"])).toBe(0);
  });
});

describe("効果の順序", () => {
  test("選ぶお邪魔の消滅が、お邪魔の全除去より先に起きる", () => {
    const waiting = settleTeamOne(["##...x", "##..x.", "......", "......", "......", "#####."]);
    expect(waiting.state.pending?.effects).toMatchObject({ picksLeft: 1, clearsObstacles: true });
    expect(keysOnBoard(waiting.state.obstacles, 0)).toHaveLength(2);
    const resumed = resumeAfterPick(rulesWith(), waiting, keyOf(5, 0));
    expect(keysOnBoard(resumed.state.obstacles, 0)).toEqual([]);
  });

  test("ラインは自陣のお邪魔を消し、同じ処理のダイヤは相手の盤面にお邪魔を置く", () => {
    const rows = [".#....", "#.#...", ".#....", ".....x", "......", "#####."];
    const settled = settleTeamOne(rows);
    expect(scoreOf(settled.state, 1)).toBe(2 + 3);
    expect(keysOnBoard(settled.state.obstacles, 0)).toEqual([]);
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([keyOf(1, 1)]);
  });
});

describe("得点の節目", () => {
  const scored = (a: number, b: number) => ({ scores: [a, b] });
  const oneTriple = ["#", ".#", "..#"];

  test("点の低いチームが、両方の盤面のリセット権を得る", () => {
    const settled = settleRound(
      rulesWith(),
      positionOf([oneTriple, []], scored(DEFAULT_SCORING.resetScore - 1, 3)),
      [1, 2],
    );
    expect(settled.state.reset).toEqual({ status: "granted", holder: 2, rights: [1, 1] });
  });

  test("リセット権は 1 度だけ配る", () => {
    const given = { status: "granted", holder: 2, rights: [0, 0] } as const;
    const settled = settleTeamOne(oneTriple, [], {
      ...scored(DEFAULT_SCORING.resetScore - 1, 3),
      reset: given,
    });
    expect(settled.state.reset).toEqual(given);
  });

  test("同点なら権利を自動で配らず、GM の判断を待つ", () => {
    const settled = settleTeamOne(
      oneTriple,
      [],
      scored(DEFAULT_SCORING.resetScore - 1, DEFAULT_SCORING.resetScore),
    );
    expect(settled.state.reset.status).toBe("awaiting-gm");
  });

  test("点の低いチームを数える", () => {
    const state = { ...positionOf([[], []]).state, scores: [3, 3] };
    expect(lowestScoringTeams(state, [1, 2])).toEqual([1, 2]);
  });

  test("勝ち点に届いたら優勝で、あとから処理するチームの処理は行わない", () => {
    const settled = settleRound(
      rulesWith(),
      positionOf([oneTriple, ["##", "##"]], scored(DEFAULT_SCORING.winScore - 1, 0)),
      [1, 2],
    );
    expect(settled.state.champion).toBe(1);
    expect(scoreOf(settled.state, 2)).toBe(0);
  });

  test("勝者側から処理するので、両方が届くなら先に処理するチームが優勝する", () => {
    const settled = settleRound(
      rulesWith(),
      positionOf(
        [
          ["##", "##"],
          ["##", "##"],
        ],
        scored(DEFAULT_SCORING.winScore - 2, DEFAULT_SCORING.winScore - 1),
      ),
      [2, 1],
    );
    expect(settled.state.champion).toBe(2);
  });
});

describe("設定した点", () => {
  const oneTriple = ["#", ".#", "..#"];
  const scoredWith = (scoring: typeof DEFAULT_SCORING, scores: number[] = []) =>
    settleTeamOne(oneTriple, [], { scoring, scores });

  test("形の得点は、設定した点で数え、記録にも同じ点が残る", () => {
    const settled = scoredWith(withShapePoints(DEFAULT_SCORING, "triple", 5));
    expect(scoreOf(settled.state, 1)).toBe(5);
    expect(settled.state.log.map(({ points }) => points)).toEqual([5]);
  });

  test("勝ち点は、設定した点で判定する", () => {
    const scoring = withWinScore(DEFAULT_SCORING, 5);
    expect(scoredWith(scoring, [scoring.winScore - 1]).state.champion).toBe(1);
    expect(scoredWith(scoring, [scoring.winScore - 2]).state.champion).toBe(0);
  });

  test("リセット権の点は、設定した点で判定する", () => {
    const scoring = withResetScore(DEFAULT_SCORING, 3);
    const reached = scoredWith(scoring, [scoring.resetScore - 1]);
    expect(reached.state.reset.status).not.toBe("dormant");
    const notYet = scoredWith(scoring, [scoring.resetScore - 2]);
    expect(notYet.state.reset.status).toBe("dormant");
  });
});
