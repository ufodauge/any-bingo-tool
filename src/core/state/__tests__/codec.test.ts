import { createByteWriter } from "@any-bingo/contract/codec/io.ts";
import { describe, expect, test, vi } from "vite-plus/test";

import {
  TAG_EDGE,
  TAG_NUM,
  TAG_TILE,
  baseStatus,
  testPlugins,
  tilePlugin,
} from "#/core/state/__tests__/testPlugins.ts";
import { createGameStatusCodec } from "#/core/state/codec.ts";

const codec = createGameStatusCodec(testPlugins);

const headerLength = codec.encode(baseStatus()).length;

const section = (tag: number, body: number[]): number[] => {
  const out = createByteWriter();
  out.varint(tag);
  out.varint(body.length);
  return [...out.written, ...body];
};

const withSections = (...sections: number[][]): Uint8Array =>
  Uint8Array.from([...codec.encode(baseStatus()), ...sections.flat()]);

describe("v5 のセクション (TLV)", () => {
  test("tag の昇順で書き、empty と同じ本体は書かない", () => {
    const status = baseStatus();
    status.sections[TAG_NUM] = 4;
    status.sections[TAG_TILE] = [[1, 0, 2]];
    status.sections[TAG_EDGE] = [];
    const bytes = codec.encode(status);
    const tail = Array.from(bytes.slice(headerLength));
    // 1 board, 密 (種類 3 = 幅 2 bit), 3 keys, 値 [1, 0, 2] を下位から詰める (01 | 00 << 2 | 10 << 4)
    const tileBody = [1, 3, 3, 0b100001];
    expect(tail).toEqual([...section(TAG_TILE, tileBody), ...section(TAG_NUM, [4])]);
    expect(codec.decode(bytes).sections).toEqual({ [TAG_TILE]: [[1, 0, 2]], [TAG_NUM]: 4 });
  });

  test("既定値だけの状態はセクションを 1 つも書かない", () => {
    const status = baseStatus();
    status.sections[TAG_NUM] = 0;
    status.sections[TAG_TILE] = [[0, 0, 0]];
    expect(codec.encode(status).length).toBe(headerLength);
    expect(codec.decode(codec.encode(status)).sections).toEqual({});
  });

  test("知らない tag は Uint8Array のまま残り、他のセクションも読める", () => {
    const bytes = withSections(
      section(TAG_TILE, [1, 1, 3, 1, 1, 2]),
      section(50, [9, 9, 9, 9]),
      section(TAG_NUM, [7]),
    );
    expect(codec.decode(bytes).sections).toEqual({
      [TAG_TILE]: [[0, 3, 0]],
      50: Uint8Array.of(9, 9, 9, 9),
      [TAG_NUM]: 7,
    });
  });

  test("同じ tag が 2 回出たら URL 全体を不正とする (知らない tag でも)", () => {
    expect(() =>
      codec.decode(withSections(section(TAG_NUM, [1]), section(TAG_NUM, [2]))),
    ).toThrow();
    expect(() => codec.decode(withSections(section(50, [1]), section(50, [2])))).toThrow();
  });

  test("セクションの長さが残りを超えると URL 全体を不正とする", () => {
    expect(() => codec.decode(withSections([TAG_NUM, 5, 1]))).toThrow();
    expect(() => codec.decode(withSections([TAG_NUM]))).toThrow();
  });

  test("壊れた・長さの合わないセクションだけが empty になり、他は残る", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const tileValueAboveMax = section(TAG_TILE, [1, 1, 3, 1, 0, 3]);
      const edgeWithoutBoards = section(TAG_EDGE, [0]);
      const numWithTrailingByte = section(TAG_NUM, [3, 3]);
      const bytes = withSections(tileValueAboveMax, edgeWithoutBoards, numWithTrailingByte);
      expect(codec.decode(bytes).sections).toEqual({ [TAG_EDGE]: [] });

      const numOutOfRange = section(TAG_NUM, [10]);
      const mixed = withSections(section(TAG_TILE, [1, 1, 3, 1, 1, 2]), numOutOfRange);
      expect(codec.decode(mixed).sections).toEqual({ [TAG_TILE]: [[0, 3, 0]] });

      const truncated = withSections(section(TAG_TILE, [1, 1]), section(TAG_NUM, [5]));
      expect(codec.decode(truncated).sections).toEqual({ [TAG_NUM]: 5 });
    } finally {
      error.mockRestore();
    }
  });

  test("v5 以外のバージョンは読めない", () => {
    const bytes = codec.encode(baseStatus());
    for (const version of [0, 1, 4, 6]) {
      expect(() => codec.decode(Uint8Array.from([version, ...bytes.slice(1)]))).toThrow();
    }
  });

  test("予約 bit は書き込みで 0、読み込みで無視する", () => {
    const bytes = codec.encode(baseStatus());
    expect(bytes[1]! & 0b10000000).toBe(0);
    const dirty = Uint8Array.from(bytes);
    dirty[1]! |= 0b10000000;
    expect(codec.decode(dirty)).toEqual(codec.decode(bytes));
  });

  test("core のフィールドが往復する", () => {
    const status = baseStatus();
    status.core = {
      seed: Number.MAX_SAFE_INTEGER,
      extraBoardSeeds: [5, 0],
      boardSize: 9,
      boardCount: 2,
      seedScope: "per-board",
      keepRoundOnReseed: true,
      allowSameElementOccurrence: true,
      palette: ["#ff0000", "#00ff00", "#0000ff", "#123abc"],
      layoutTag: 127,
    };
    expect(codec.decode(codec.encode(status)).core).toEqual(status.core);
  });
});

describe("changeKind / coalescingKeys", () => {
  test("core のフィールド名と s<tag> を並べる", () => {
    const a = baseStatus();
    const b = baseStatus();
    expect(codec.changeKind(a, b)).toBe("");
    b.core.seed += 1;
    b.core.palette = [...b.core.palette, "#000000"];
    b.sections[TAG_TILE] = [[1]];
    b.sections[TAG_NUM] = 2;
    expect(codec.changeKind(a, b)).toBe(`seed+palette+s${TAG_TILE}+s${TAG_NUM}`);
  });

  test("未設定のセクションは empty と同じ扱い", () => {
    const a = baseStatus();
    const b = baseStatus();
    b.sections[TAG_NUM] = 0;
    b.sections[TAG_TILE] = [];
    expect(codec.changeKind(a, b)).toBe("");
  });

  test("まとめる対象は seed / extraBoardSeeds / palette と coalesce のセクション", () => {
    expect([...codec.coalescingKeys].toSorted()).toEqual(
      ["seed", "extraBoardSeeds", "palette", `s${TAG_EDGE}`].toSorted(),
    );
  });
});

describe("プラグインの定義", () => {
  test("empty() は同じ参照を返す", () => {
    expect(tilePlugin.state!.empty()).toBe(tilePlugin.state!.empty());
  });

  test("tag の重複は codec の構築で弾く", () => {
    expect(() => createGameStatusCodec([...testPlugins, testPlugins[0]!])).toThrow(/tag/);
  });

  test("tag は 1..127", async () => {
    const { definePlugin } = await import("#/core/plugin/definePlugin.ts");
    expect(() => definePlugin({ id: "x", tag: 0, label: "x" })).toThrow();
    expect(() => definePlugin({ id: "x", tag: 128, label: "x" })).toThrow();
  });
});

describe("知らない tag のセクション (opaque)", () => {
  const OPAQUE_LOW = 64;
  const OPAQUE_HIGH = 100;
  const OPAQUE_BELOW_KNOWN = 2;

  test("decode して encode すると同じ byte になり、知っている tag と昇順に混ざる", () => {
    const bytes = withSections(
      section(OPAQUE_BELOW_KNOWN, [8]),
      section(TAG_TILE, [1, 3, 3, 0b100001]),
      section(TAG_NUM, [4]),
      section(OPAQUE_LOW, [1, 2, 3]),
      section(OPAQUE_HIGH, [255]),
    );
    const status = codec.decode(bytes);
    expect(status.sections[OPAQUE_LOW]).toEqual(Uint8Array.of(1, 2, 3));
    expect(Array.from(codec.encode(status))).toEqual(Array.from(bytes));
  });

  test("本体は元の buffer のコピーで、書き換えても元に影響しない", () => {
    const bytes = withSections(section(OPAQUE_LOW, [1, 2, 3]));
    const status = codec.decode(bytes);
    (status.sections[OPAQUE_LOW] as Uint8Array)[0] = 99;
    expect(bytes[headerLength + 2]).toBe(1);
  });

  test("長さ 0 の本体は書かない", () => {
    const status = baseStatus();
    status.sections[OPAQUE_LOW] = new Uint8Array();
    expect(codec.encode(status).length).toBe(headerLength);
  });

  test("changeKind は opaque セクションの変化を s<tag> で返す", () => {
    const a = baseStatus();
    const b = baseStatus();
    a.sections[OPAQUE_LOW] = Uint8Array.of(1);
    b.sections[OPAQUE_LOW] = Uint8Array.of(1);
    expect(codec.changeKind(a, b)).toBe("");
    b.sections[OPAQUE_LOW] = Uint8Array.of(2);
    b.sections[OPAQUE_HIGH] = Uint8Array.of(3);
    b.sections[TAG_NUM] = 1;
    expect(codec.changeKind(a, b)).toBe(`s${TAG_NUM}+s${OPAQUE_LOW}+s${OPAQUE_HIGH}`);
  });
});
