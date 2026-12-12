import { describe, expect, test } from "vite-plus/test";

import { defaultGameStatus } from "#/app/codecRegistry.ts";
import { cellSizeModeOf, withCellSizeMode } from "#/plugins/layout-random-rects/cellSizeMode.ts";

describe("マスの大きさの 3 択", () => {
  test("既定は通常。layoutTag と squareOnly の組み合わせで表す", () => {
    const status = structuredClone(defaultGameStatus);
    expect(cellSizeModeOf(status)).toBe("normal");

    const square = withCellSizeMode(status, "random-square");
    expect(square.core.layoutTag).toBe(2);
    expect(cellSizeModeOf(square)).toBe("random-square");

    const random = withCellSizeMode(square, "random");
    expect(cellSizeModeOf(random)).toBe("random");

    const normal = withCellSizeMode(random, "normal");
    expect(normal.core.layoutTag).toBe(1);
    expect(cellSizeModeOf(normal)).toBe("normal");
  });

  test("元の状態は書き換えない。通常に戻しても squareOnly は残す", () => {
    const status = structuredClone(defaultGameStatus);
    const random = withCellSizeMode(status, "random");
    expect(status.core.layoutTag).toBe(1);
    expect(withCellSizeMode(random, "normal").sections[2]).toEqual({ squareOnly: false });
  });
});
