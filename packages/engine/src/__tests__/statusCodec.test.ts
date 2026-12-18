import { uint } from "@any-bingo/contract/codec/codec.ts";
import { createByteWriter } from "@any-bingo/contract/codec/io.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import { describe, expect, test, vi } from "vite-plus/test";

import { GRID_LAYOUT_ID, GRID_LAYOUT_TAG, layoutPlugin } from "#/__tests__/support.ts";
import { unwrapErr, unwrapOk } from "#/__tests__/unwrap.ts";
import { createRegistry } from "#/registry.ts";
import { createDefaultGameStatus, type GameStatus } from "#/status.ts";
import { createStatusCodec } from "#/statusCodec.ts";

const TAG_TILE = 5;
const TAG_EDGE = 6;
const TAG_NUM = 7;

const tilePlugin = erasePlugin(
  definePlugin<{ readonly state: KeyedRows }>({
    id: "test-tile",
    tag: TAG_TILE,
    label: "tile",
    icon: "hash",
    state: keyedRowsState({
      keySpace: "tile",
      lifetime: "round",
      valueMax: 3,
      holdsPaletteNumbers: true,
    }),
  }),
);

const edgePlugin = erasePlugin(
  definePlugin<{ readonly state: KeyedRows }>({
    id: "test-edge",
    tag: TAG_EDGE,
    label: "edge",
    icon: "hash",
    state: keyedRowsState({
      keySpace: "edge",
      lifetime: "lattice",
      valueMax: 8,
      holdsPaletteNumbers: true,
      coalesceRapidWrites: true,
    }),
  }),
);

const numPlugin = erasePlugin(
  definePlugin<{ readonly state: number }>({
    id: "test-num",
    tag: TAG_NUM,
    label: "num",
    icon: "hash",
    state: { codec: uint({ max: 9 }), lifetime: "persistent", empty: () => 0 },
  }),
);

const registryOf = (plugins = [tilePlugin, edgePlugin, numPlugin]) =>
  createRegistry({
    plugins: [layoutPlugin(GRID_LAYOUT_ID, GRID_LAYOUT_TAG), ...plugins],
    defaultLayoutId: GRID_LAYOUT_ID,
  });

const baseStatus = (): GameStatus => {
  const status = createDefaultGameStatus(GRID_LAYOUT_TAG);
  status.core.seed = 123;
  return status;
};

const codec = createStatusCodec(unwrapOk(registryOf()));

const headerLength = codec.encode(baseStatus()).length;

const section = (tag: number, body: number[]): number[] => {
  const out = createByteWriter();
  out.varint(tag);
  out.varint(body.length);
  return [...out.written, ...body];
};

const withSections = (...sections: number[][]): Uint8Array =>
  Uint8Array.from([...codec.encode(baseStatus()), ...sections.flat()]);

describe("v6 のセクション (TLV)", () => {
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

  test("v7 以外のバージョンは読めない", () => {
    const bytes = codec.encode(baseStatus());
    for (const version of [0, 1, 4, 5, 6, 8]) {
      expect(() => codec.decode(Uint8Array.from([version, ...bytes.slice(1)]))).toThrow();
    }
  });

  test("中身の設定は bit 7 に入り、空から始める設定が往復する", () => {
    const seeded = baseStatus();
    expect(codec.encode(seeded)[1]! & 0b10000000).toBe(0);
    const empty = baseStatus();
    empty.core.contents = "empty";
    const bytes = codec.encode(empty);
    expect(bytes[1]! & 0b10000000).toBe(0b10000000);
    expect(codec.decode(bytes).core.contents).toBe("empty");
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
      contents: "empty",
      palette: [
        { color: "#ff0000", owner: 1 },
        { color: "#00ff00", owner: 2 },
        { color: "#0000ff", owner: 0 },
        { color: "#123abc", owner: 8 },
      ],
      layoutTag: 127,
      ruleTag: 50,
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
    b.core.palette = [...b.core.palette, { color: "#000000", owner: 0 }];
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

describe("登録簿との関係", () => {
  test("tag が重複した登録簿は作れないので、codec も作れない", () => {
    expect(unwrapErr(registryOf([tilePlugin, tilePlugin])).problems.length).toBeGreaterThan(0);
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

describe("v6 で足した項目", () => {
  test("既定のパレットは同じ 3 色で、持ち主は [1, 2, 0]", () => {
    const { palette } = baseStatus().core;
    expect(palette.map(({ color }) => color)).toEqual(["#fc5f5f", "#5661fb", "#befeee"]);
    expect(palette.map(({ owner }) => owner)).toEqual([1, 2, 0]);
  });

  test("色ごとの持ち主と、選ばれているルールの tag が往復する", () => {
    const status = baseStatus();
    status.core.palette = [
      { color: "#010203", owner: 2 },
      { color: "#040506", owner: 0 },
    ];
    status.core.ruleTag = 77;
    const decoded = codec.decode(codec.encode(status)).core;
    expect(decoded.palette).toEqual(status.core.palette);
    expect(decoded.ruleTag).toBe(77);
  });

  test("ルールを選んでいない既定の状態は ruleTag が 0", () => {
    expect(codec.decode(codec.encode(baseStatus())).core.ruleTag).toBe(0);
  });

  test("色の持ち主が範囲の外なら書き込みで throw する", () => {
    const status = baseStatus();
    status.core.palette = [{ color: "#000000", owner: 9 }];
    expect(() => codec.encode(status)).toThrow();
  });

  test("base64url の往復で同じ状態に戻る", () => {
    const status = baseStatus();
    status.sections[TAG_NUM] = 3;
    expect(codec.decodeFromBase64Url(codec.encodeToBase64Url(status))).toEqual(status);
  });
});
