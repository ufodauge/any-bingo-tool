import assert from "node:assert";
import { isDeepStrictEqual } from "node:util";
import { deflateRawSync } from "node:zlib";

import { migrateLegacy } from "../../src/app/migrateLegacy.ts";
import { gameStatusCodec } from "../../src/app/codecRegistry.ts";
import { layoutShapeDef } from "../../src/plugins/layout-shape/def.ts";
import { fullShape } from "../../src/plugins/layout-shape/shape.ts";
import { outlineDef } from "../../src/plugins/outline/def.ts";
import { piecesDef } from "../../src/plugins/pieces/def.ts";
import { wallsDef } from "../../src/plugins/walls/def.ts";
import { normalizeColor } from "../../src/core/codec/bytes.ts";
import { createWriter } from "../../src/core/state/spec.ts";
import {
  LEGACY_FORMAT_VERSION as FORMAT_VERSION,
  decode,
  decodeFromBase64Url,
  encode,
  encodeToBase64Url,
} from "../../src/core/state/legacy/gameStatusCodec.ts";
import type { LegacyGameStatus as GameStatus } from "../../src/core/state/legacy/schema.ts";

const textEncoder = new TextEncoder();

const base64UrlOf = (bytes: Uint8Array): string =>
  bytes.toBase64({ alphabet: "base64url", omitPadding: true });

const currentJsonStdBase64 = (status: GameStatus): string =>
  textEncoder.encode(JSON.stringify(status)).toBase64();

const jsonBase64Url = (status: GameStatus): string =>
  base64UrlOf(textEncoder.encode(JSON.stringify(status)));

const DEFAULT_COLORS = ["#fc5f5f", "#5661fb", "#befeee"];

const QUICK_DEFAULTS = {
  pointsCalculate: "count",
  cellSize: "normal",
  boardSize: 7,
  boardCount: 1,
  allowSameElementOccurrence: false,
  seedScope: "shared",
  keepMarksOnSeedChange: false,
  hiddenBoardBits: 0,
  colors: DEFAULT_COLORS,
} as const;

type QuickField = readonly [key: string, value: unknown, fallback: unknown];

const nonDefaultFields = (fields: readonly QuickField[]): Record<string, unknown> | undefined => {
  const changed = fields.filter(([, value, fallback]) => !isDeepStrictEqual(value, fallback));
  return changed.length > 0
    ? Object.fromEntries(changed.map(([key, value]) => [key, value]))
    : undefined;
};

const toQuickJson = ({ seed, extraBoardSeeds, mode, color }: GameStatus): string =>
  JSON.stringify({
    s: seed,
    e: extraBoardSeeds.length > 0 ? extraBoardSeeds : undefined,
    m: nonDefaultFields([
      ["p", mode.pointsCalculate, QUICK_DEFAULTS.pointsCalculate],
      ["c", mode.cellSize, QUICK_DEFAULTS.cellSize],
      ["b", mode.boardSize, QUICK_DEFAULTS.boardSize],
      ["n", mode.boardCount, QUICK_DEFAULTS.boardCount],
      ["a", mode.allowSameElementOccurrence, QUICK_DEFAULTS.allowSameElementOccurrence],
      ["ss", mode.seedScope, QUICK_DEFAULTS.seedScope],
      ["k", mode.keepMarksOnSeedChange, QUICK_DEFAULTS.keepMarksOnSeedChange],
    ]),
    c: nonDefaultFields([
      ["h", color.default.hiddenBoardBits, QUICK_DEFAULTS.hiddenBoardBits],
      ["c", color.colors, QUICK_DEFAULTS.colors],
    ]),
  });

const quickJsonBase64Url = (status: GameStatus): string =>
  base64UrlOf(textEncoder.encode(toQuickJson(status)));

const deflateJsonBase64Url = (status: GameStatus): string =>
  base64UrlOf(deflateRawSync(textEncoder.encode(JSON.stringify(status))));

const assertRoundTrip = (label: string, status: GameStatus): void => {
  const bytes = encode(status);
  const decoded = decode(bytes);
  assert.deepStrictEqual(decoded, status, `[${label}] decode(encode(x)) !== x`);

  const base64url = encodeToBase64Url(status);
  const decodedFromBase64Url = decodeFromBase64Url(base64url);
  assert.deepStrictEqual(decodedFromBase64Url, status, `[${label}] base64url round-trip failed`);
};

type LabeledBytes = readonly [label: string, bytes: Uint8Array];

const assertAllRejected = (cases: readonly LabeledBytes[]): void => {
  for (const [label, bytes] of cases) {
    assert.throws(() => decode(bytes), Error, `[${label}] should throw`);
  }
};

const withTail = (
  base: Uint8Array,
  cases: ReadonlyArray<readonly [string, number[]]>,
  end: number[] = [],
) =>
  cases.map(([label, tail]): LabeledBytes => [label, Uint8Array.from([...base, ...tail, ...end])]);

const assertV4Stable = (bytes: Uint8Array): void => {
  assert.deepStrictEqual(
    Array.from(gameStatusCodec.encode(gameStatusCodec.decode(bytes))),
    Array.from(bytes),
  );
};

const createLcg = (seedInit: number) => {
  let state = seedInit;
  return () => (state = (state * 1103515245 + 12345) & 0x7fffffff) >> 8;
};

const zeros = (length: number): number[] => Array.from({ length }, () => 0);

const filledMarks = (
  random: () => number,
  boards: number,
  cells: number,
  colors: number,
  rate: number,
): number[][] =>
  Array.from({ length: boards }, () =>
    Array.from({ length: cells }, () =>
      random() % 1000 < rate * 1000 ? (random() % colors) + 1 : 0,
    ),
  );

const filledMarksFromSeed = (
  boards: number,
  cells: number,
  colors: number,
  rate: number,
  seedInit = 1,
): number[][] => filledMarks(createLcg(seedInit), boards, cells, colors, rate);

const everyTilePainted = (boards: number, cells: number, colors: number): number[][] =>
  Array.from({ length: boards }, (_, board) =>
    Array.from({ length: cells }, (_, index) => ((index * 5 + board * 3) % colors) + 1),
  );

const spreadColors = (length: number, count: number, stride: number): number[] =>
  Array.from({ length }, (_, index) =>
    index % stride === 1 && (index - 1) / stride < count ? (((index - 1) / stride) % 8) + 1 : 0,
  );

const oneBoardDefaults: GameStatus = {
  seed: 123456,
  extraBoardSeeds: [],
  mode: {
    pointsCalculate: "count",
    cellSize: "normal",
    boardSize: 7,
    boardCount: 1,
    allowSameElementOccurrence: false,
    seedScope: "shared",
    keepMarksOnSeedChange: false,
  },
  color: {
    default: { hiddenBoardBits: 0 },
    colors: DEFAULT_COLORS,
  },
  marks: [],
  customPoints: [],
};

const twoBoardsSharedSeed: GameStatus = {
  seed: 42,
  extraBoardSeeds: [],
  mode: {
    pointsCalculate: "size",
    cellSize: "random-square",
    boardSize: 5,
    boardCount: 2,
    allowSameElementOccurrence: true,
    seedScope: "shared",
    keepMarksOnSeedChange: true,
  },
  color: {
    default: { hiddenBoardBits: 0b10 },
    colors: DEFAULT_COLORS,
  },
  marks: [],
  customPoints: [],
};

const twoBoardsPerBoardSeed: GameStatus = {
  seed: 987654,
  extraBoardSeeds: [321098],
  mode: {
    pointsCalculate: "count",
    cellSize: "random",
    boardSize: 9,
    boardCount: 2,
    allowSameElementOccurrence: false,
    seedScope: "per-board",
    keepMarksOnSeedChange: false,
  },
  color: {
    default: { hiddenBoardBits: 0b11 },
    colors: ["#fc5f5f", "#5661fb", "#befeee", "#000000", "#ffffff", "#123abc"],
  },
  marks: [],
  customPoints: [],
};

const manyColors: GameStatus = {
  seed: 7,
  extraBoardSeeds: [8],
  mode: {
    pointsCalculate: "size",
    cellSize: "normal",
    boardSize: 3,
    boardCount: 2,
    allowSameElementOccurrence: false,
    seedScope: "shared",
    keepMarksOnSeedChange: false,
  },
  color: {
    default: { hiddenBoardBits: 0 },
    colors: [
      "#ff0000",
      "#00ff00",
      "#0000ff",
      "#ffff00",
      "#ff00ff",
      "#00ffff",
      "#abcdef",
      "#112233",
    ],
  },
  marks: [],
  customPoints: [],
};

const largeSeed: GameStatus = {
  seed: Number.MAX_SAFE_INTEGER,
  extraBoardSeeds: [Number.MAX_SAFE_INTEGER - 1, 0],
  mode: {
    pointsCalculate: "count",
    cellSize: "normal",
    boardSize: 3,
    boardCount: 2,
    allowSameElementOccurrence: false,
    seedScope: "per-board",
    keepMarksOnSeedChange: false,
  },
  color: {
    default: { hiddenBoardBits: 0 },
    colors: ["#fc5f5f"],
  },
  marks: [],
  customPoints: [],
};

const samples: Array<{ label: string; status: GameStatus }> = [
  { label: "1 board, 0 extra seeds (typical)", status: oneBoardDefaults },
  { label: "2 boards, shared seed", status: twoBoardsSharedSeed },
  { label: "2 boards, per-board seed, 6 colors", status: twoBoardsPerBoardSeed },
  { label: "2 boards, 8 colors (5+)", status: manyColors },
  { label: "large seed (MAX_SAFE_INTEGER)", status: largeSeed },
];

const v4 = gameStatusCodec;

const checkSampleRoundTrips = (): void => {
  console.log("Running round-trip correctness assertions...\n");
  for (const { label, status } of samples) {
    assertRoundTrip(label, status);
    console.log(`  OK  ${label}`);
  }

  assertRoundTrip("seed = 0", { ...oneBoardDefaults, seed: 0, extraBoardSeeds: [] });
  console.log("  OK  seed = 0");
};

const checkColorNormalization = (): void => {
  const shortHex: GameStatus = {
    ...oneBoardDefaults,
    color: {
      ...oneBoardDefaults.color,
      colors: ["#f00", "#0F0", "#00f", "#ABCDEF", "red", "#12345678"],
    },
  };
  const decoded = decode(encode(shortHex));
  assert.deepStrictEqual(decoded.color.colors, [
    "#ff0000",
    "#00ff00",
    "#0000ff",
    "#abcdef",
    "#000000",
    "#000000",
  ]);
  assert.strictEqual(normalizeColor("#fC5"), "#ffcc55");
  console.log("  OK  color normalization (#rgb, uppercase, invalid, alpha)");
};

const withBitsSet = (bytes: Uint8Array, index: number, mask: number): Uint8Array => {
  const dirty = Uint8Array.from(bytes);
  dirty[index]! |= mask;
  return dirty;
};

const checkReservedBitsIgnored = (): void => {
  const reserved = 0b11100000;
  const bytes = encode(oneBoardDefaults);
  assert.strictEqual(bytes[2]! & reserved, 0);
  assert.deepStrictEqual(decode(withBitsSet(bytes, 2, reserved)), oneBoardDefaults);
  console.log("  OK  reserved bits ignored");
};

const checkFlagsBit7Ignored = (): void => {
  const bit7 = 0b10000000;
  const bytes = encode(twoBoardsSharedSeed);
  assert.strictEqual(bytes[1]! & bit7, 0);
  assert.deepStrictEqual(decode(withBitsSet(bytes, 1, bit7)), twoBoardsSharedSeed);
  console.log("  OK  flags bit 7 set is ignored");
};

const decodeIgnoringFailure = (bytes: Uint8Array): void => {
  try {
    decode(bytes);
  } catch {}
};

const checkMalformedInputsRejected = (): void => {
  const valid = encode(twoBoardsPerBoardSeed);
  const bad: LabeledBytes[] = [
    ["empty", new Uint8Array()],
    ["unknown version", Uint8Array.from([FORMAT_VERSION + 1, ...valid.slice(1)])],
    ["version 0", Uint8Array.from([0, ...valid.slice(1)])],
    ["cellSize index 3", Uint8Array.from([FORMAT_VERSION, 0b110, 0, 0, 0, 0])],
    ["overlong varint (seed)", Uint8Array.from([FORMAT_VERSION, 0, 0, ...Array(20).fill(0x80), 0])],
    [
      "varint over MAX_SAFE_INTEGER",
      Uint8Array.from([FORMAT_VERSION, 0, 0, ...Array(7).fill(0xff), 0x7f, 0, 0]),
    ],
    ["extraBoardSeeds count 256", Uint8Array.from([FORMAT_VERSION, 0, 0, 0, 0x80, 0x02, 0])],
    ["colors count 256", Uint8Array.from([FORMAT_VERSION, 0, 0, 0, 0, 0x80, 0x02])],
    ["huge colors count", Uint8Array.from([FORMAT_VERSION, 0, 0, 0, 0, 0xff, 0xff, 0xff, 0x7f])],
    ...Array.from({ length: valid.length }, (_, length): LabeledBytes => [
      `truncated to ${length} bytes`,
      valid.slice(0, length),
    ]),
  ];
  assertAllRejected(bad);
  console.log(`  OK  ${bad.length} malformed inputs rejected`);

  const random = createLcg(12345);
  for (let i = 0; i < 2000; i++) {
    decodeIgnoringFailure(Uint8Array.from({ length: random() % 40 }, () => random() & 0xff));
  }
  for (const text of ["", "!!!", "AAAA=", "not base64 at all", "A"]) {
    assert.throws(() => decodeFromBase64Url(text), Error, `[${text}] should throw`);
  }
  console.log("  OK  garbage input does not hang or crash");
};

const withMarks = (base: GameStatus, marks: number[][]): GameStatus => ({ ...base, marks });

const checkMarks = (): void => {
  const eightColors: GameStatus = {
    ...manyColors,
    mode: { ...manyColors.mode, boardSize: 9, boardCount: 2 },
  };

  assertRoundTrip("marks: empty array", withMarks(oneBoardDefaults, []));
  assertRoundTrip("marks: all zero", withMarks(oneBoardDefaults, [zeros(49)]));
  assertRoundTrip("marks: sparse", withMarks(oneBoardDefaults, [[...zeros(10), 2, ...zeros(38)]]));
  assertRoundTrip("marks: dense", withMarks(oneBoardDefaults, filledMarksFromSeed(1, 49, 3, 1)));
  assertRoundTrip("marks: 1 color (1 bit)", withMarks(largeSeed, [[1, 0, 1, 1, 0, 0, 1, 0, 1]]));
  assertRoundTrip("marks: 0 colors", {
    ...oneBoardDefaults,
    color: { ...oneBoardDefaults.color, colors: [] },
    marks: [zeros(49)],
  });
  assertRoundTrip(
    "marks: 2 boards x 81 x 8 colors",
    withMarks(eightColors, filledMarksFromSeed(2, 81, 8, 1)),
  );
  assertRoundTrip(
    "marks: boards with different modes",
    withMarks(eightColors, [zeros(81), ...filledMarksFromSeed(1, 81, 8, 0.1)]),
  );
  for (const rate of [0.05, 0.3, 0.7, 1]) {
    for (let k = 0; k < 20; k++) {
      assertRoundTrip(
        `marks: random rate ${rate} #${k}`,
        withMarks(eightColors, filledMarksFromSeed(2, 81, 8, rate, k + 1)),
      );
    }
  }
  console.log("  OK  marks round-trips (empty, sparse, dense, 2 x 81 x 8 colors, random)");
};

const checkOutOfRangeMarksWrittenAsZero = (): void => {
  const bad = withMarks(oneBoardDefaults, [[...zeros(5), 9, -1, 1.5, ...zeros(41)]]);
  assert.deepStrictEqual(decode(encode(bad)).marks, [zeros(49)]);
  console.log("  OK  out-of-range marks are written as 0");
};

const checkVersion1DecodesWithEmptyMarks = (): void => {
  const v3 = encode(oneBoardDefaults);
  assert.deepStrictEqual(Array.from(v3.slice(-2)), [0, 0]);
  const v1 = Uint8Array.from([1, ...v3.slice(1, -2)]);
  assert.deepStrictEqual(decode(v1), oneBoardDefaults);
  console.log("  OK  version 1 input decodes with empty marks");
};

const checkMalformedMarksRejected = (): void => {
  const base = encode(oneBoardDefaults).slice(0, -2);
  const colorsCount = oneBoardDefaults.color.colors.length;
  const cases: Array<[string, number[]]> = [
    ["too many boards", [3]],
    ["unknown mode", [1, 3, 49]],
    ["too many cells (82)", [1, 0, 82]],
    ["huge cell count", [1, 0, 0xff, 0xff, 0x7f]],
    ["sparse: count > cells", [1, 2, 4, 5]],
    ["sparse: index >= cells", [1, 2, 4, 1, 4, 1]],
    ["sparse: indices not ascending", [1, 2, 4, 2, 2, 1, 1, 1]],
    ["sparse: duplicate index", [1, 2, 4, 2, 1, 1, 1, 1]],
    ["sparse: color 0", [1, 2, 4, 1, 0, 0]],
    ["sparse: color out of range", [1, 2, 4, 1, 0, colorsCount + 1]],
    ["sparse: truncated pair", [1, 2, 4, 1, 0]],
    ["dense: truncated", [1, 1, 49, 0b01]],
  ];

  const fiveColors: GameStatus = {
    ...oneBoardDefaults,
    color: { ...oneBoardDefaults.color, colors: Array(5).fill("#000000") },
  };
  const head = encode(fiveColors).slice(0, -2);
  assert.throws(() => decode(Uint8Array.from([...head, 1, 1, 4, 6, 0, 0])), Error);
  assert.throws(() => decode(Uint8Array.from([...head, 1, 1, 4, 7, 0, 0])), Error);
  assert.deepStrictEqual(decode(Uint8Array.from([...head, 1, 1, 4, 5, 0, 0])).marks, [
    [5, 0, 0, 0],
  ]);

  assertAllRejected(withTail(base, cases, [0]));
  for (const marks of [[[...zeros(10), 2, ...zeros(38)]], filledMarksFromSeed(1, 49, 3, 1)]) {
    const valid = encode(withMarks(oneBoardDefaults, marks));
    for (let length = base.length; length < valid.length - 1; length++) {
      assert.throws(() => decode(valid.slice(0, length)), Error, `[marks truncated ${length}]`);
    }
  }
  assert.throws(() => encode(withMarks(oneBoardDefaults, [zeros(82)])), Error);
  assert.throws(() => encode(withMarks(oneBoardDefaults, [zeros(9), zeros(9), zeros(9)])), Error);
  console.log(`  OK  ${cases.length} malformed marks inputs rejected`);
};

const withPoints = (base: GameStatus, customPoints: number[]): GameStatus => ({
  ...base,
  customPoints,
});

const checkCustomPoints = (): void => {
  const lengthOf = (points: number[]) => encode(withPoints(oneBoardDefaults, points)).length;
  const emptyLength = lengthOf([]);

  assertRoundTrip("points: empty", withPoints(oneBoardDefaults, []));
  assertRoundTrip("points: positive", withPoints(oneBoardDefaults, [5]));
  assertRoundTrip("points: negative", withPoints(oneBoardDefaults, [-1, -64]));
  assertRoundTrip("points: two boards", withPoints(twoBoardsSharedSeed, [12, -3]));
  assertRoundTrip("points: leading zero", withPoints(twoBoardsSharedSeed, [0, 7]));
  assertRoundTrip("points: limits", withPoints(twoBoardsSharedSeed, [99999, -99999]));
  assertRoundTrip(
    "points: with marks",
    withPoints({ ...oneBoardDefaults, marks: [[1, 0, 2, ...zeros(46)]] }, [-8]),
  );

  assert.strictEqual(lengthOf([0, 0]), emptyLength);
  assert.deepStrictEqual(decode(encode(withPoints(oneBoardDefaults, [0, 0]))).customPoints, []);
  assert.deepStrictEqual(decode(encode(withPoints(oneBoardDefaults, [3, 0]))).customPoints, [3]);
  assert.strictEqual(lengthOf([3, 0]), lengthOf([3]));
  assert.strictEqual(lengthOf([63]) - emptyLength, 1);
  assert.strictEqual(lengthOf([99999, -99999]) - emptyLength, 3 + 3);

  const marked = withPoints({ ...oneBoardDefaults, marks: [[1, ...zeros(48)]] }, []);
  const v3 = encode(marked);
  assert.strictEqual(v3.at(-1), 0);
  assert.deepStrictEqual(decode(Uint8Array.from([2, ...v3.slice(1, -1)])), marked);

  const base = encode(oneBoardDefaults).slice(0, -1);
  const cases: Array<[string, number[]]> = [
    ["too many boards", [5, 0, 0, 0, 0, 0]],
    ["huge count", [0xff, 0xff, 0x7f]],
    ["value 100000 (zigzag 200000)", [1, 0xc0, 0x9a, 0x0c]],
    ["value -100000 (zigzag 199999)", [1, 0xbf, 0x9a, 0x0c]],
    ["huge value", [1, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x7f]],
    ["missing value", [1]],
    ["truncated varint", [1, 0x80]],
    ["missing second value", [2, 2]],
    ["missing section", []],
  ];
  assertAllRejected(withTail(base, cases));
  assert.deepStrictEqual(
    decode(Uint8Array.from([...base, 1, 0xbd, 0x9a, 0x0c])).customPoints,
    [-99999],
  );
  assert.throws(() => encode(withPoints(oneBoardDefaults, [100000])), Error);
  assert.throws(() => encode(withPoints(oneBoardDefaults, [1.5])), Error);
  assert.throws(() => encode(withPoints(oneBoardDefaults, [1, 2, 3, 4, 5])), Error);
  console.log(`  OK  customPoints round-trips, v2 compatibility, ${cases.length} malformed inputs`);
};

const reencode = (status: GameStatus): Uint8Array => v4.encode(migrateLegacy(status));

const growth = (base: Uint8Array, grown: Uint8Array): string =>
  `+${grown.length - base.length} bytes (${base.length} -> ${grown.length})`;

const NO_LIMIT = Infinity;
const FILL_ONLY_DELTA_MAX = 4;

type DeltaRow = { label: string; v3: number; v4: number; delta: number; limit: number };

const measureDelta = (label: string, status: GameStatus, limit: number): DeltaRow => {
  const v3Length = encode(status).length;
  const v4Length = reencode(status).length;
  return { label, v3: v3Length, v4: v4Length, delta: v4Length - v3Length, limit };
};

const assertWithinLimit = ({ label, delta, limit }: DeltaRow): void =>
  assert.ok(delta <= limit, `[${label}] v4 is ${delta} bytes larger than v3 (limit ${limit})`);

const isFillOnly = (status: GameStatus) =>
  status.color.default.hiddenBoardBits === 0 &&
  status.mode.pointsCalculate === "count" &&
  status.mode.cellSize !== "random" &&
  status.customPoints.length === 0;

const nineByNine: GameStatus = {
  ...manyColors,
  mode: { ...manyColors.mode, boardSize: 9, boardCount: 2, pointsCalculate: "count" },
};

const checkV4SampleRoundTrips = (): void => {
  console.log("\nRunning v4 assertions...\n");
  for (const { label, status } of samples) {
    const bytes = reencode(status);
    assert.strictEqual(bytes[0], 4, `[${label}] version byte`);
    assertV4Stable(bytes);
    assert.deepStrictEqual(
      v4.decodeFromBase64Url(v4.encodeToBase64Url(migrateLegacy(status))).core,
      migrateLegacy(status).core,
    );
  }
  console.log("  OK  v4 round-trips (samples)");
};

const measureV4GrowthOverV3 = (): DeltaRow[] => {
  const percent = (rate: number) => Math.round(rate * 100);
  const deltaRows: DeltaRow[] = [
    ...samples.map(({ label, status }) =>
      measureDelta(label, status, isFillOnly(status) ? FILL_ONLY_DELTA_MAX : NO_LIMIT),
    ),
    ...[0.05, 0.3, 1].flatMap((rate) => [
      measureDelta(
        `1 board 7x7, 3 colors, fill ${percent(rate)}%`,
        { ...oneBoardDefaults, marks: filledMarksFromSeed(1, 49, 3, rate, 3) },
        FILL_ONLY_DELTA_MAX,
      ),
      measureDelta(
        `2 boards 9x9, 8 colors, fill ${percent(rate)}%`,
        { ...nineByNine, marks: filledMarksFromSeed(2, 81, 8, rate, 5) },
        FILL_ONLY_DELTA_MAX,
      ),
    ]),
    measureDelta(
      "1 board 7x7, fill + customPoints [3, -2]",
      { ...oneBoardDefaults, marks: filledMarksFromSeed(1, 49, 3, 0.3, 3), customPoints: [3, -2] },
      NO_LIMIT,
    ),
    measureDelta(
      "2 boards 9x9 random, size mode, hidden 0b11, fill 50%",
      {
        ...nineByNine,
        mode: { ...nineByNine.mode, cellSize: "random", pointsCalculate: "size" },
        color: { ...nineByNine.color, default: { hiddenBoardBits: 0b11 } },
        marks: filledMarksFromSeed(2, 81, 8, 0.5, 5),
      },
      NO_LIMIT,
    ),
  ];
  deltaRows.forEach(assertWithinLimit);
  console.log(
    `  OK  v4 is at most ${FILL_ONLY_DELTA_MAX} bytes larger than v3 for fill-only states`,
  );
  return deltaRows;
};

const everyTilePaintedStatus = () =>
  migrateLegacy({ ...nineByNine, marks: everyTilePainted(2, 81, 8) });

const checkWorstCaseFill = (): void => {
  const worst = everyTilePaintedStatus();
  const worstBytes = v4.encode(worst);
  assertV4Stable(worstBytes);
  console.log(
    `  OK  worst case (9x9, 2 boards, every tile painted): ${worstBytes.length} bytes, ?s= ${v4.encodeToBase64Url(worst).length} chars`,
  );
};

const checkOutlineSize = (): void => {
  const outlined = migrateLegacy(nineByNine);
  outlined.sections[outlineDef.tag!] = [spreadColors(81, 10, 8)];
  const base = v4.encode(migrateLegacy(nineByNine));
  const withOutline = v4.encode(outlined);
  assertV4Stable(withOutline);
  console.log(
    `  OK  outline 10 tiles (9x9, 1 board): ${growth(base, withOutline)}, ?s= ${v4.encodeToBase64Url(outlined).length} chars`,
  );
};

const checkWallsAndWorstCaseSize = (): void => {
  const wallsTag = wallsDef.tag!;
  const wallRow = spreadColors(180, 40, 4);
  assert.strictEqual(wallRow.filter((v) => v !== 0).length, 40);
  const walled = migrateLegacy(nineByNine);
  walled.sections[wallsTag] = [wallRow];
  const base = v4.encode(migrateLegacy(nineByNine));
  const withWalls = v4.encode(walled);
  assertV4Stable(withWalls);
  assert.deepStrictEqual(v4.decode(withWalls).sections[wallsTag], [wallRow]);
  console.log(
    `  OK  walls 40 edges (9x9, 1 board): ${growth(base, withWalls)}, ?s= ${v4.encodeToBase64Url(walled).length} chars`,
  );

  const heavy = everyTilePaintedStatus();
  heavy.sections[wallsTag] = [wallRow, wallRow.map((v, i) => (v === 0 ? 0 : ((i + 3) % 8) + 1))];
  heavy.sections[outlineDef.tag!] = [spreadColors(81, 10, 8)];
  heavy.sections[piecesDef.tag!] = [
    Array.from({ length: 8 }, (_, n) => ({
      key: n * 10 + (n % 2),
      icon: 7 + n * 11,
      color: n % 4,
    })),
  ];
  const heavyBytes = v4.encode(heavy);
  assertV4Stable(heavyBytes);
  console.log(
    `  OK  worst case + walls 40 x 2 boards + outline 10 tiles + 8 pieces: ${heavyBytes.length} bytes, ?s= ${v4.encodeToBase64Url(heavy).length} chars`,
  );
};

const checkPiecesSize = (): void => {
  const piecesTag = piecesDef.tag!;
  const piece = (n: number) => ({ key: (n * 10) % 81, icon: (7 + n * 11) % 89, color: n % 4 });
  const placed = migrateLegacy(nineByNine);
  placed.sections[piecesTag] = [Array.from({ length: 8 }, (_, n) => piece(n))];
  const base = v4.encode(migrateLegacy(nineByNine));
  const withPieces = v4.encode(placed);
  assertV4Stable(withPieces);
  assert.deepStrictEqual(v4.decode(withPieces).sections[piecesTag], placed.sections[piecesTag]);
  console.log(
    `  OK  pieces 8 (9x9, 1 board): ${growth(base, withPieces)}, ?s= ${v4.encodeToBase64Url(placed).length} chars`,
  );

  const full = migrateLegacy(nineByNine);
  full.sections[piecesTag] = Array.from({ length: 2 }, () =>
    Array.from({ length: 16 }, (_, n) => piece(n)),
  );
  const fullBytes = v4.encode(full);
  assertV4Stable(fullBytes);
  console.log(
    `  OK  pieces 16 x 2 boards (upper limit): ${growth(base, fullBytes)}, ?s= ${v4.encodeToBase64Url(full).length} chars`,
  );
};

const checkShapeSize = (): void => {
  const shapeTag = layoutShapeDef.tag!;
  const base = v4.encode(migrateLegacy(nineByNine));
  const shaped = migrateLegacy(nineByNine);
  shaped.core.layoutTag = shapeTag;
  const shape = fullShape(9, 9);
  for (const corner of [0, 8, 72, 80]) shape.present[corner] = 0;
  shaped.sections[shapeTag] = shape;
  const withShape = v4.encode(shaped);
  assertV4Stable(withShape);
  assert.deepStrictEqual(v4.decode(withShape).sections[shapeTag], shape);
  assert.strictEqual(v4.decode(withShape).core.layoutTag, shapeTag);
  const body = createWriter();
  layoutShapeDef.state!.encode(shape, body);
  assert.strictEqual(body.bytes.length, 12);
  console.log(
    `  OK  shape 9x9 (4 corners missing): ${growth(base, withShape)}, body 12 bytes, ?s= ${v4.encodeToBase64Url(shaped).length} chars`,
  );
};

const signed = (delta: number): string => `${delta >= 0 ? "+" : ""}${delta}`;

const printV3ToV4Table = (deltaRows: readonly DeltaRow[]): void => {
  console.log("\nv3 -> v4 size (bytes):\n");
  const labelWidth = Math.max(...deltaRows.map((r) => r.label.length));
  for (const r of deltaRows) {
    console.log(
      `  ${r.label.padEnd(labelWidth)}  v3 ${String(r.v3).padStart(3)}  v4 ${String(r.v4).padStart(3)}  (${signed(r.delta)})`,
    );
  }
};

type Sample = (typeof samples)[number];

const COMPARISON_COLUMNS: ReadonlyArray<{ header: string; value: (sample: Sample) => string }> = [
  { header: "state", value: ({ label }) => label },
  {
    header: "JSON+std-b64 (current)",
    value: ({ status }) => String(currentJsonStdBase64(status).length),
  },
  { header: "JSON+b64url (fix only)", value: ({ status }) => String(jsonBase64Url(status).length) },
  {
    header: "quick-JSON+b64url",
    value: ({ status }) => String(quickJsonBase64Url(status).length),
  },
  {
    header: "deflate(JSON)+b64url",
    value: ({ status }) => String(deflateJsonBase64Url(status).length),
  },
  { header: "binary+b64url", value: ({ status }) => String(encodeToBase64Url(status).length) },
];

const printQueryLengthComparison = (): void => {
  const widths = COMPARISON_COLUMNS.map(({ header, value }) =>
    Math.max(header.length, ...samples.map((sample) => value(sample).length)),
  );
  const printRow = (cells: string[]) =>
    console.log(cells.map((cell, i) => cell.padEnd(widths[i]!, " ")).join(" | "));

  console.log("Query-string length comparison (characters, after base64url encoding):\n");
  printRow(COMPARISON_COLUMNS.map(({ header }) => header));
  printRow(widths.map((w) => "-".repeat(w)));
  for (const sample of samples) printRow(COMPARISON_COLUMNS.map(({ value }) => value(sample)));
};

const printRawByteLengthsAndExamples = (): void => {
  console.log("\nBinary format raw byte lengths and example query strings:\n");
  for (const { label, status } of samples) {
    console.log(`  ${label}`);
    console.log(`    bytes: ${encode(status).length}`);
    console.log(`    ?s=${encodeToBase64Url(status)}`);
  }
};

const printMarksSizeByFillRate = (): void => {
  console.log("\nSize with marks (2 boards x 81 cells, 8 colors; query string chars):\n");
  const random = createLcg(7);
  const base: GameStatus = {
    ...manyColors,
    mode: { ...manyColors.mode, boardSize: 9, boardCount: 2 },
  };
  for (const rate of [0, 0.05, 0.1, 0.25, 0.5, 0.75, 1]) {
    const status = { ...base, marks: filledMarks(random, 2, 81, 8, rate) };
    console.log(
      `  fill ${String(Math.round(rate * 100)).padStart(3)}%  bytes ${String(encode(status).length).padStart(3)}  base64url ${String(encodeToBase64Url(status).length).padStart(3)}  (JSON+b64url ${jsonBase64Url(status).length})`,
    );
  }
};

checkSampleRoundTrips();
checkColorNormalization();
checkReservedBitsIgnored();
checkFlagsBit7Ignored();
checkMalformedInputsRejected();
checkMarks();
checkOutOfRangeMarksWrittenAsZero();
checkVersion1DecodesWithEmptyMarks();
checkMalformedMarksRejected();
checkCustomPoints();
checkV4SampleRoundTrips();
const deltaRows = measureV4GrowthOverV3();
checkWorstCaseFill();
checkOutlineSize();
checkWallsAndWorstCaseSize();
checkPiecesSize();
checkShapeSize();
printV3ToV4Table(deltaRows);
console.log("\nAll assertions passed.\n");
printQueryLengthComparison();
printRawByteLengthsAndExamples();
printMarksSizeByFillRate();
