import { MARK_CELLS_MAX } from "@any-bingo/contract/limits.ts";
import { describe, expect, test } from "vite-plus/test";

import { blank, drawn, positionOf, rulesWith, shown, SIDE } from "#/__tests__/support.ts";
import {
  DEFAULT_EFFECT_SETUP,
  withSameIconRounds,
  withShapeEffect,
  type EffectId,
} from "#/effects.ts";
import { keyAt } from "#/grid.ts";
import { lowestScoringTeams } from "#/milestones.ts";
import type { Position } from "#/position.ts";
import { DEFAULT_SCORING, withResetScore, withShapePoints, withWinScore } from "#/scoring.ts";
import { resumeAfterPick, settleRound } from "#/settle.ts";
import { findShapes, hasCenter, SHAPE_IDS, type ShapeCells, type ShapeId } from "#/shapes.ts";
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

  test("相手の盤面の同じ位置が塗られていたら、塗りを消してお邪魔を置く", () => {
    const settled = settleTeamOne(ring, [".", ".#"]);
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([keyOf(1, 1)]);
    expect(drawn(settled, 1)).toEqual(shown([".", ".x"]));
  });

  test("後に処理する相手が同じ確定で取ったマスも潰し、相手はそのマスで形を作れない", () => {
    const settled = settleRound(rulesWith(), positionOf([ring, ["#", ".#", "..#"]]), [1, 2]);
    expect(scoreOf(settled.state, 2)).toBe(0);
    expect(drawn(settled, 1)).toEqual(shown(["#", ".x", "..#"]));
  });

  test("相手の盤面の同じ位置が無敵マスなら、お邪魔を置かない", () => {
    const settled = settleTeamOne(ring, [".", ".i"]);
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([]);
    expect(drawn(settled, 1)).toEqual(shown([".", ".i"]));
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

describe("効果の割り当て", () => {
  const withAssignment = (shape: ShapeId, effect: EffectId) => ({
    effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, shape, effect),
  });
  const ring = [".#.", "#.#", ".#."];

  test("形の効果を「なし」にすると、点は数えても効果は起きない", () => {
    const settled = settleTeamOne(ring, [], withAssignment("diamond", "none"));
    expect(scoreOf(settled.state, 1)).toBe(DEFAULT_SCORING.shapePoints.diamond);
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([]);
  });

  test("ダイヤの効果を別の形に付けると、その形の中央と同じ位置にお邪魔を置く", () => {
    const settled = settleTeamOne(
      ["#.#", ".#.", "#.#"],
      [],
      withAssignment("triple", "place-obstacle"),
    );
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([keyOf(1, 1)]);
  });

  test("ラインの中央は、5 マスの真ん中のマスになる", () => {
    const settled = settleTeamOne(["#####"], [], withAssignment("line", "place-obstacle"));
    expect(keysOnBoard(settled.state.obstacles, 1)).toEqual([keyOf(2, 0)]);
  });

  test("ホールドの効果をなくすと、中央も消える", () => {
    const settled = settleTeamOne(["#.#", "###", "#.#"], [], withAssignment("hold", "none"));
    expect(keysOnBoard(settled.state.invincible, 0)).toEqual([]);
    expect(drawn(settled, 0)).toEqual(blank());
  });

  test("キューブの効果をお邪魔を選んで消すにしたまま、他の形にも同じ効果を付けると、数の分だけ選ばせる", () => {
    const rows = ["##...x", "##..x.", "......", "......", "#####."];
    const settled = settleTeamOne(rows, [], withAssignment("line", "pick-obstacle"));
    expect(settled.state.pending?.effects.picksLeft).toBe(2);
  });

  test.each(SHAPE_IDS.filter((shape) => !hasCenter(shape)))(
    "中央のない形 (%s) には、中央を使う効果を付けられない",
    (shape) => {
      expect(withShapeEffect(DEFAULT_EFFECT_SETUP, shape, "place-obstacle")).toBe(
        DEFAULT_EFFECT_SETUP,
      );
      expect(withShapeEffect(DEFAULT_EFFECT_SETUP, shape, "invincible")).toBe(DEFAULT_EFFECT_SETUP);
    },
  );
});

describe("アイコンを同一にする", () => {
  const boardsOf = (sameIcons: readonly { readonly boardIndex: number }[]) =>
    sameIcons.map(({ boardIndex }) => boardIndex);
  const SAME_ICON_COUNT = 5;
  const sameIconOnCube = {
    effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon"),
  };
  const rulesWithIcons = (seed = 7) => rulesWith(SIDE, seed, SAME_ICON_COUNT);
  const cubeRows = ["##", "##"];
  const settleCube = (rules = rulesWithIcons(), state = {}) =>
    settleRound(rules, positionOf([cubeRows, []], { ...sameIconOnCube, ...state }), [1]);

  test("効果が起きると、アイコンが 1 つ選ばれ、設定のラウンド数が残る", () => {
    const [sameIcon] = settleCube().state.sameIcons;
    expect(sameIcon?.icon).toBeLessThan(SAME_ICON_COUNT);
    expect(sameIcon?.roundsLeft).toBe(DEFAULT_EFFECT_SETUP.sameIconRounds);
  });

  test("そろえられるのは、効果を起こしたチームの相手の盤面だけ", () => {
    expect(boardsOf(settleCube().state.sameIcons)).toEqual([1]);
    const second = settleRound(
      rulesWithIcons(),
      {
        ...positionOf([[], cubeRows], sameIconOnCube),
        colors: positionOf([[], cubeRows]).colors.map((row, i) =>
          i === 1 ? row.map((c) => (c === 0 ? 0 : 2)) : row,
        ),
      },
      [2],
    );
    expect(boardsOf(second.state.sameIcons)).toEqual([0]);
  });

  test("両チームが同じラウンドに起こすと、両方の盤面がそろう", () => {
    const both = positionOf([cubeRows, cubeRows], sameIconOnCube);
    const settled = settleRound(
      rulesWithIcons(),
      {
        ...both,
        colors: both.colors.map((row, i) => (i === 1 ? row.map((c) => (c === 0 ? 0 : 2)) : row)),
      },
      [1, 2],
    );
    expect(boardsOf(settled.state.sameIcons).toSorted((a, b) => a - b)).toEqual([0, 1]);
  });

  test("設定のラウンド数を変えると、残りのラウンド数も変わる", () => {
    const effectSetup = withSameIconRounds(sameIconOnCube.effectSetup, 7);
    expect(settleCube(rulesWithIcons(), { effectSetup }).state.sameIcons[0]?.roundsLeft).toBe(7);
  });

  test("アイコンは状態と種から決まり、同じ入力なら同じアイコンになる", () => {
    expect(settleCube().state.sameIcons).toEqual(settleCube().state.sameIcons);
  });

  test("種を変えると、選ばれるアイコンが変わりうる", () => {
    const icons = new Set(
      Array.from(
        { length: 20 },
        (_, seed) => settleCube(rulesWithIcons(seed)).state.sameIcons[0]?.icon,
      ),
    );
    expect(icons.size).toBeGreaterThan(1);
  });

  describe("同一にするマス数", () => {
    const CELLS = SIDE * SIDE;
    const withCells = (sameIconCells: number) => ({
      effectSetup: { ...sameIconOnCube.effectSetup, sameIconCells },
    });
    const keysAfter = (sameIconCells: number, seed = 7) =>
      settleCube(rulesWithIcons(seed), withCells(sameIconCells)).state.sameIcons[0]?.keys;

    test("n マスだけが選ばれ、すべて盤面のマスで重ならない", () => {
      const keys = keysAfter(5) ?? [];
      expect(keys).toHaveLength(5);
      expect(new Set(keys).size).toBe(5);
      expect(keys.every((key) => key >= 0 && key < CELLS)).toBe(true);
    });

    test("n がマス数以上なら、全マスが選ばれる", () => {
      const all = Array.from({ length: CELLS }, (_, key) => key);
      expect(keysAfter(CELLS)).toEqual(all);
      expect(keysAfter(MARK_CELLS_MAX)).toEqual(all);
      expect(settleCube().state.sameIcons[0]?.keys).toEqual(all);
    });

    test("やり直しても同じマスが選ばれ、種を変えると選びが変わりうる", () => {
      expect(keysAfter(5)).toEqual(keysAfter(5));
      const variants = new Set(
        Array.from({ length: 20 }, (_, seed) => JSON.stringify(keysAfter(5, seed))),
      );
      expect(variants.size).toBeGreaterThan(1);
    });

    test("選ばれたマスは、アイコンと同じ状態に持つ", () => {
      const [sameIcon] = settleCube(rulesWithIcons(), withCells(3)).state.sameIcons;
      expect(sameIcon).toMatchObject({ boardIndex: 1, roundsLeft: expect.any(Number) });
      expect(sameIcon?.keys).toHaveLength(3);
    });
  });

  test("アイコンが無いときは、何も起きない", () => {
    expect(settleCube(rulesWith()).state.sameIcons).toEqual([]);
  });

  test("ラウンドが進むごとに残りが減り、使い切ると戻る", () => {
    const rounds = 3;
    const effectSetup = withSameIconRounds(sameIconOnCube.effectSetup, rounds);
    const started = settleCube(rulesWithIcons(), { effectSetup });
    const left = Array.from({ length: rounds }).reduce<{ position: Position; seen: number[] }>(
      ({ position, seen }) => {
        const next = settleRound(rulesWithIcons(), position, [1]);
        return { position: next, seen: [...seen, next.state.sameIcons[0]?.roundsLeft ?? 0] };
      },
      { position: started, seen: [] },
    ).seen;
    expect(left).toEqual([2, 1, 0]);
  });

  test("効果が重なったら、新しい方で数え直す", () => {
    const aged = settleCube(rulesWithIcons(), {
      sameIcons: [{ boardIndex: 1, icon: 1, keys: [0], roundsLeft: 1 }],
    });
    expect(aged.state.sameIcons.map(({ roundsLeft }) => roundsLeft)).toEqual([
      DEFAULT_EFFECT_SETUP.sameIconRounds,
    ]);
  });

  test("お邪魔を選ぶ待ちの間は進まず、選び終えたラウンドの効果として起きる", () => {
    const rows = ["##...x", "##..x.", "......"];
    const effectSetup = withShapeEffect(
      withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "pick-obstacle"),
      "triple",
      "same-icon",
    );
    const waiting = settleRound(
      rulesWithIcons(),
      positionOf([[...rows, "#", ".#", "..#"].slice(0, 6), []], { effectSetup }),
      [1],
    );
    expect(waiting.state.pending).toBeDefined();
    expect(waiting.state.sameIcons).toEqual([]);
    const resumed = resumeAfterPick(rulesWithIcons(), waiting, keyOf(5, 0));
    expect(resumed.state.sameIcons[0]?.roundsLeft).toBe(effectSetup.sameIconRounds);
  });
});
