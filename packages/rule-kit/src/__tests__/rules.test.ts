import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { ALLOW } from "@any-bingo/contract/op.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  denialMarkOf,
  enforcementCodec,
  enforcementOfInput,
  enforcementSetting,
  verdictOf,
} from "#/enforcement.ts";
import { boardOfTeam, isTileOwnedBy, teamOfBoard, teamOfTile } from "#/ownership.ts";

const TEAMS: TeamsQuery = { teamCount: 2, colorOwners: [1, 2, 1] };

describe("強制の度合い", () => {
  test("許されたら通し、許されないときは度合いのまま拒否する", () => {
    expect(verdictOf("block", true)).toEqual(ALLOW);
    expect(verdictOf("hint", false)).toEqual({ kind: "deny", strength: "hint" });
    expect(verdictOf("block", false)).toEqual({ kind: "deny", strength: "block" });
  });

  test("表示だけなら控えめな印、拒むなら置けない印をマスに付ける", () => {
    expect(denialMarkOf("hint")).toBe("discouraged");
    expect(denialMarkOf("block")).toBe("unavailable");
  });

  test("設定はオンで拒む・オフで表示だけのトグルで、入力から度合いを読める", () => {
    const node = enforcementSetting("block", "intent");
    expect(node).toMatchObject({ kind: "toggle", pressed: true, intent: "intent" });
    expect(enforcementOfInput({ kind: "boolean", value: false })).toBe("hint");
    expect(enforcementOfInput({ kind: "boolean", value: true })).toBe("block");
    expect(enforcementOfInput({ kind: "number", value: 1 })).toBeUndefined();
    expect(enforcementOfInput({ kind: "none" })).toBeUndefined();
  });

  test("バイト列に書いて読むと同じになる", () => {
    const bytes = Uint8Array.from(encodeToBytes(enforcementCodec, "block"));
    expect(decodeFromBytes(enforcementCodec, bytes)).toBe("block");
  });
});

describe("盤面の持ち主", () => {
  test("盤面 1 枚目はチーム 1、2 枚目はチーム 2", () => {
    expect([0, 1].map(teamOfBoard)).toEqual([1, 2]);
    expect([1, 2].map(boardOfTeam)).toEqual([0, 1]);
  });

  test("塗られた色の持ち主がマスのチームで、1 チームが複数の色を持てる", () => {
    const paint = [[1, 2, 3, 0]];
    expect([0, 1, 2, 3].map((key) => teamOfTile(paint, TEAMS, 0, key))).toEqual([1, 2, 1, 0]);
    const ownedByOne = isTileOwnedBy(paint, TEAMS, 0, 1);
    expect([0, 1, 2, 3].map(ownedByOne)).toEqual([true, false, true, false]);
  });
});
