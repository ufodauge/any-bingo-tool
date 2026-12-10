import * as vb from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { boardSizes, boardSizeSchema } from "../status";

describe("boardSizes", () => {
  test("どの大きさも boardSizeSchema を通って変わらない", () => {
    expect(boardSizes.map((size) => vb.parse(boardSizeSchema, size))).toEqual(boardSizes);
  });
});
