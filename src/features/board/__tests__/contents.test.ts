import { describe, expect, test } from "vite-plus/test";

import { drawContents } from "#/features/board/contents.ts";

type IconWeight = Parameters<typeof drawContents>[0]["iconConfigs"][number];

const icons: IconWeight[] = Array.from({ length: 12 }, (_, i) => ({
  pathImage: `i${i}`,
  enabled: true,
  required: i < 2,
  weight: 1,
}));

const input = {
  iconConfigs: icons,
  boardCount: 2,
  seed: 7,
  boardSeeds: undefined,
  allowSameElementOccurrence: false,
};

describe("drawContents の抽選数 (contentSlots)", () => {
  test("ボードごとの contentSlots の数だけ抽選する (size² 固定ではない)", () => {
    const drawn = drawContents({ ...input, contentSlots: [5, 9] });
    expect(drawn.map((board) => board.length)).toEqual([5, 9]);
  });

  test("必須の要素は、抽選数が許す限り必ず入る", () => {
    const [board] = drawContents({ ...input, contentSlots: [4, 4] });
    expect(board).toContain("i0");
    expect(board).toContain("i1");
  });

  test("抽選数が要素の数より多いときは、重複を許して穴埋めする", () => {
    const [board] = drawContents({ ...input, contentSlots: [20, 1] });
    expect(board).toHaveLength(20);
  });

  test("抽選数 0 は空。同じ抽選数なら結果は決定的", () => {
    expect(drawContents({ ...input, contentSlots: [0, 0] })).toEqual([[], []]);
    expect(drawContents({ ...input, contentSlots: [6, 6] })).toEqual(
      drawContents({ ...input, contentSlots: [6, 6] }),
    );
  });
});
