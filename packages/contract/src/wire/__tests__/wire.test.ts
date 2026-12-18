import { describe, expect, test } from "vite-plus/test";

import { decodeFromBytes, encodeToBytes, type Codec } from "#/codec/codec.ts";
import { paletteColor, tokenColor } from "#/color.ts";
import { wireTileDecorationCodec } from "#/wire/appearance.ts";
import { iconNameCodec, targetCodec, tileRefCodec } from "#/wire/common.ts";
import { wireContextCodec } from "#/wire/context.ts";
import { wireDocBlocksCodec } from "#/wire/doc.ts";
import { WIRE_ENTRIES, WIRE_ENTRY_NUMBERS, wireIntentCodec } from "#/wire/entries.ts";
import { wireManifestCodec } from "#/wire/manifest.ts";
import { wireEnvelopesCodec, wireOpsCodec, wireVerdictCodec } from "#/wire/op.ts";
import { wireInputValueCodec, wireViewNodesCodec } from "#/wire/view.ts";

const roundTrip = <T>(codec: Codec<T>, value: T): T =>
  decodeFromBytes(codec, Uint8Array.from(encodeToBytes(codec, value)));

describe("説明の文書の codec", () => {
  const blocks = [
    { kind: "heading" as const, level: 1 as const, text: "形づくり", icon: "shapes" as const },
    { kind: "heading" as const, level: 2 as const, text: "目的" },
    { kind: "paragraph" as const, text: "30 点を先に取ったチームの勝ち。" },
    {
      kind: "list" as const,
      ordered: true,
      current: 1,
      items: [
        { text: "勝った方を選ぶ", icon: "dot" as const },
        { text: "置く", icon: "square-plus" as const, tint: paletteColor(2) },
        { text: "説明だけ" },
      ],
    },
    {
      kind: "table" as const,
      header: ["形", "点"],
      rows: [
        [
          {
            kind: "diagram" as const,
            diagram: {
              label: "キューブ",
              columns: 2,
              cells: ["filled" as const, "filled" as const, "vacant" as const, "any" as const],
              tint: paletteColor(1),
            },
          },
          { kind: "text" as const, text: "2" },
        ],
      ],
    },
    {
      kind: "diagram" as const,
      diagram: { label: "斜め", columns: 1, cells: ["filled" as const] },
    },
  ];

  test("見出し・段落・箇条・表・形の図は、そのまま往復する", () => {
    expect(roundTrip(wireDocBlocksCodec, blocks)).toMatchObject(blocks);
  });

  test("知らない見出しの段や図のマスは読めない", () => {
    const bad = encodeToBytes(wireDocBlocksCodec, [{ kind: "heading", level: 1, text: "x" }]);
    bad[2] = 9;
    expect(() => decodeFromBytes(wireDocBlocksCodec, Uint8Array.from(bad))).toThrow();
  });
});

describe("ABI の値の codec", () => {
  test("entry の番号は 1 から 20 まで重ならない", () => {
    expect([...WIRE_ENTRY_NUMBERS].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
    expect(WIRE_ENTRIES.judge.number).toBe(14);
  });

  test("アイコンは名前で書き、知らない名前は読めない", () => {
    expect(roundTrip(iconNameCodec, "check")).toBe("check");
    const unknown = encodeToBytes(wireIntentCodec, new TextEncoder().encode("nope"));
    expect(() => decodeFromBytes(iconNameCodec, Uint8Array.from(unknown))).toThrow();
  });

  test("マニフェスト", () => {
    const manifest = {
      id: "example",
      tag: 64,
      label: "ラベル",
      icon: "check" as const,
      slot: "rule" as const,
      enabledByDefault: true as const,
      conditions: [
        { kind: "board-count" as const, equals: 2 as const },
        { kind: "board-size" as const, oneOf: [3, 5] },
        { kind: "unit-cells" as const },
      ],
      state: { lifetime: "tiles" as const, capacity: 32 },
      local: { persistence: "device" as const },
      consumes: ["tile-color"],
      layer: "mark" as const,
      entries: [1, 3, 11],
      tools: [
        {
          id: "t",
          label: "道具",
          icon: "eraser" as const,
          primary: true as const,
          listensTo: ["tile" as const, "edge" as const],
          onlyWhenOwnSlotActive: undefined,
          defaultWhenOwnSlotActive: true as const,
          handles: ["click" as const, "options" as const],
        },
      ],
      settingsGroup: "grid" as const,
    };
    expect(roundTrip(wireManifestCodec, manifest)).toEqual(manifest);
  });

  test("状態の entry (18・19) の要求と返事が往復する", () => {
    const { stateOccupies, stateRelocate } = WIRE_ENTRIES;
    expect(roundTrip(stateOccupies.request, { boardIndex: 1, key: 80 })).toEqual({
      boardIndex: 1,
      key: 80,
    });
    expect(roundTrip(stateOccupies.response, true)).toBe(true);
    const grab = {
      tool: 1,
      target: { kind: "badge" as const, boardIndex: 0, key: 2, badgeId: "p" },
    };
    expect(roundTrip(WIRE_ENTRIES.toolGrabbable.request, grab)).toEqual(grab);
    expect(roundTrip(WIRE_ENTRIES.toolGrabbable.response, false)).toBe(false);
    const move = { boardIndex: 0, from: 2, to: 7 };
    expect(roundTrip(stateRelocate.request, move)).toEqual(move);
    expect(roundTrip(stateRelocate.response, Uint8Array.of(1, 2))).toEqual(Uint8Array.of(1, 2));
  });

  test("文脈", () => {
    const context = {
      state: Uint8Array.of(1, 2, 3),
      local: new Uint8Array(0),
      ports: [{ id: "teams", query: Uint8Array.of(2, 0) }],
    };
    expect(roundTrip(wireContextCodec, context)).toEqual(context);
  });

  test("操作の列と、命令の封筒", () => {
    const ops = [
      { kind: "set-state" as const, bytes: Uint8Array.of(1) },
      { kind: "set-local" as const, bytes: Uint8Array.of() },
      { kind: "command" as const, port: "tile-color", command: Uint8Array.of(0, 1) },
    ];
    expect(roundTrip(wireOpsCodec, ops)).toEqual(ops);
    const relocation = [{ kind: "relocate-tile" as const, boardIndex: 1, from: 3, to: 80 }];
    expect(roundTrip(wireOpsCodec, relocation)).toEqual(relocation);
    const envelopes = [{ port: "board", command: Uint8Array.of(0, 0), origin: "x" }];
    expect(roundTrip(wireEnvelopesCodec, envelopes)).toEqual(envelopes);
  });

  test("判定", () => {
    expect(roundTrip(wireVerdictCodec, { kind: "allow" })).toEqual({ kind: "allow" });
    expect(roundTrip(wireVerdictCodec, { kind: "deny", strength: "hint" })).toEqual({
      kind: "deny",
      strength: "hint",
    });
  });

  test("タイルの見た目", () => {
    const decoration = {
      background: paletteColor(3),
      ring: tokenColor("concealed"),
      content: { kind: "concealed" as const, label: "?" },
      badges: [{ id: "b", resource: 4, ring: paletteColor(1), text: "ひとり" }],
      marks: ["highlight" as const, "obstacle" as const, "idle" as const],
      preview: paletteColor(2),
      hidesBadgeText: true as const,
    };
    expect(roundTrip(wireTileDecorationCodec, decoration)).toEqual(decoration);
  });

  test("バッジの文字は無くても往復する", () => {
    const decoration = { badges: [{ id: "b" }], marks: [] };
    expect(roundTrip(wireTileDecorationCodec, decoration)).toMatchObject(decoration);
  });

  test("タイルと対象", () => {
    const at = { boardIndex: 1, tile: { key: 7, x: 1, y: 2, width: 2, height: 1 }, tileIndex: 3 };
    expect(roundTrip(tileRefCodec, at)).toEqual(at);
    for (const target of [
      { kind: "tile" as const, boardIndex: 0, key: 4 },
      { kind: "edge" as const, boardIndex: 1, edge: 12 },
      { kind: "unit" as const, boardIndex: 0, unit: 8 },
      { kind: "badge" as const, boardIndex: 0, key: 2, badgeId: "b" },
    ]) {
      expect(roundTrip(targetCodec, target)).toEqual(target);
    }
  });

  test("画面の部品は、入れ子の group と sides を含めて往復する", () => {
    const intent = Uint8Array.of(9);
    const leaf = { kind: "counter" as const, label: "n", value: -3, mark: paletteColor(2) };
    const nodes = [
      leaf,
      {
        kind: "button" as const,
        icon: "eraser" as const,
        label: "消す",
        intent,
        disabled: true,
        closesMenu: true as const,
      },
      {
        kind: "group" as const,
        label: "g",
        arrangement: "wrap" as const,
        children: [
          {
            kind: "swatches" as const,
            label: "色",
            colors: [paletteColor(1), tokenColor("unpainted")],
            itemLabels: ["a", "b"],
            shape: "ring" as const,
            selected: 1,
            intent,
          },
          {
            kind: "sides" as const,
            top: leaf,
            right: leaf,
            bottom: leaf,
            left: { kind: "toggle-grid" as const, label: "", columns: 2, cells: [] },
          },
        ],
      },
    ];
    const codec = wireViewNodesCodec(wireIntentCodec);
    expect(roundTrip(codec, nodes)).toMatchObject(nodes);
  });

  test("段の帯は、段ごとの残りの数と今の段のボタン (キー付き) を含めて往復する", () => {
    const intent = Uint8Array.of(3);
    const nodes = [
      {
        kind: "steps" as const,
        label: "進め方",
        current: 1,
        steps: [
          {
            icon: "dot" as const,
            label: "勝者を選ぶ",
            quotas: [],
          },
          {
            icon: "square-plus" as const,
            label: "置く",
            tint: paletteColor(1),
            quotas: [
              { tint: paletteColor(1), total: 2, left: 1 },
              { total: 1, left: 1 },
            ],
          },
        ],
        actions: [
          {
            kind: "button" as const,
            icon: "check" as const,
            label: "確定",
            intent,
            prominence: "default" as const,
            hotkey: "enter" as const,
          },
        ],
      },
    ];
    const codec = wireViewNodesCodec(wireIntentCodec);
    expect(roundTrip(codec, nodes)).toMatchObject(nodes);
  });

  test("文字の入力欄は、文字の値を含めて往復する", () => {
    const nodes = [
      { kind: "text-field" as const, label: "文字", value: "ひとり", intent: Uint8Array.of(4) },
    ];
    const codec = wireViewNodesCodec(wireIntentCodec);
    expect(roundTrip(codec, nodes)).toMatchObject(nodes);
  });

  test("入力の値", () => {
    for (const input of [
      { kind: "none" as const },
      { kind: "boolean" as const, value: true },
      { kind: "number" as const, value: -5 },
      { kind: "text" as const, value: "あ" },
    ]) {
      expect(roundTrip(wireInputValueCodec, input)).toEqual(input);
    }
  });
});
