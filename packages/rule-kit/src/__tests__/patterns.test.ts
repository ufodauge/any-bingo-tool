import { describe, expect, test } from "vite-plus/test";

import { definePattern, findPatternMatches, patternOf, type CellField } from "#/board/patterns.ts";

const fieldFrom = (rows: readonly string[], isVacant?: (symbol: string) => boolean): CellField => {
  const symbolAt = ({ x, y }: { x: number; y: number }) => rows[y]?.[x] ?? "";
  return {
    width: rows[0]!.length,
    height: rows.length,
    isFilled: (point) => symbolAt(point) === "#",
    isVacant: (point) => (isVacant ?? ((symbol) => symbol === "."))(symbolAt(point)),
  };
};

describe("形の向き", () => {
  test("同じ向きは重ねて 1 つにする", () => {
    expect(definePattern("cube", ["##", "##"], "quarter-turns-and-mirror").variants).toHaveLength(
      1,
    );
    expect(definePattern("line", ["#####"], "quarter-turns").variants).toHaveLength(2);
  });

  test("90 度回すと幅と高さが入れ替わる", () => {
    const [, turned] = definePattern("l", ["#..", "###"], "quarter-turns").variants;
    expect(turned).toEqual(patternOf(["##", "#.", "#."]));
  });

  test("反転を含めると、鏡像だけが違う形は 8 通りになる", () => {
    expect(definePattern("l", ["#..", "###"], "quarter-turns-and-mirror").variants).toHaveLength(8);
    expect(definePattern("l", ["#..", "###"], "quarter-turns").variants).toHaveLength(4);
  });

  test("知らない記号は受け付けない", () => {
    expect(() => patternOf(["x"])).toThrow();
  });
});

describe("形の照合", () => {
  test("斜めの 3 マスは、どちらの斜めも見つかる", () => {
    const diagonal = definePattern("triple", ["#??", "?#?", "??#"], "quarter-turns-and-mirror");
    const matches = findPatternMatches(fieldFrom(["#.#", ".#.", "#.#"]), [diagonal]);
    expect(matches).toHaveLength(2);
    expect(matches.every(({ id }) => id === "triple")).toBe(true);
  });

  test("4 マスの斜めには、3 マスの斜めが 2 つ入る", () => {
    const diagonal = definePattern("triple", ["#??", "?#?", "??#"], "quarter-turns-and-mirror");
    const matches = findPatternMatches(fieldFrom(["#...", ".#..", "..#.", "...#"]), [diagonal]);
    expect(matches.map(({ origin }) => origin)).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]);
  });

  test("縦にも横にも並ぶ 1x5 は、向きごとに別の一致になる", () => {
    const line = definePattern("line", ["#####"], "quarter-turns");
    const matches = findPatternMatches(fieldFrom(["#####", "#....", "#....", "#....", "#...."]), [
      line,
    ]);
    expect(matches.map(({ origin }) => origin)).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
    expect(matches[0]!.filled).toHaveLength(5);
  });

  test("空きとみなすマスは、呼ぶ側が決める (お邪魔 x を空きに含める)", () => {
    const cube = definePattern("cube", [".##.", ".##."], "fixed");
    const rows = ["x##x", "x##x"];
    expect(findPatternMatches(fieldFrom(rows), [cube])).toEqual([]);
    expect(
      findPatternMatches(
        fieldFrom(rows, (symbol) => symbol === "." || symbol === "x"),
        [cube],
      ),
    ).toHaveLength(1);
  });

  test("盤面からはみ出す窓は照合しない", () => {
    const cube = definePattern("cube", ["##", "##"], "fixed");
    expect(findPatternMatches(fieldFrom(["#"]), [cube])).toEqual([]);
  });

  test("一致した形の、塗られているマスの位置を返す", () => {
    const hold = definePattern("hold", ["#.#", "###", "#.#"], "quarter-turns");
    const [match] = findPatternMatches(fieldFrom(["#.#", "###", "#.#"]), [hold]);
    expect(match?.filled).toHaveLength(7);
  });
});
