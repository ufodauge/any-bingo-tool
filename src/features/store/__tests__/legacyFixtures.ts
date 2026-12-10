import { encodeToBase64Url } from "../../../core/state/legacy/gameStatusCodec";
import type { LegacyGameStatus as GameStatus } from "../../../core/state/legacy/schema";

export type LegacyFixture = {
  name: string;
  kind: "binary" | "json";
  /** ?s= (binary) または ?game-status= (json) の値 */
  raw: string;
};

const toBase64Url = (bytes: number[]) =>
  Uint8Array.from(bytes).toBase64({ alphabet: "base64url", omitPadding: true });

// colors = #ff0000 / #00ff00 / #0000ff
const RGB = [0xff, 0x00, 0x00, 0x00, 0xff, 0x00, 0x00, 0x00, 0xff];

// random モードで塗ったもの。marks の添字は generateRandomRects が返した順
const randomPainted: GameStatus = {
  seed: 12345,
  extraBoardSeeds: [777],
  mode: {
    pointsCalculate: "size",
    cellSize: "random",
    boardSize: 5,
    boardCount: 2,
    allowSameElementOccurrence: true,
    seedScope: "per-board",
    keepMarksOnSeedChange: true,
  },
  color: { default: { hiddenBoardBits: 1 }, colors: ["#fc5f5f", "#5661fb", "#befeee"] },
  marks: [
    [1, 0, 2, 3, 0, 0, 1, 0, 0, 2],
    [0, 3, 0, 0, 1, 2],
  ],
  customPoints: [3, -2],
};

const randomSquarePainted: GameStatus = {
  ...randomPainted,
  seed: 42,
  extraBoardSeeds: [],
  mode: { ...randomPainted.mode, cellSize: "random-square", boardCount: 1, seedScope: "shared" },
  color: { default: { hiddenBoardBits: 0 }, colors: ["#fc5f5f", "#5661fb", "#befeee"] },
  marks: [[0, 0, 1, 0, 2, 3, 3, 0, 1, 0, 0, 2, 0]],
  customPoints: [],
};

const normalPainted: GameStatus = {
  seed: 999999,
  extraBoardSeeds: [],
  mode: {
    pointsCalculate: "count",
    cellSize: "normal",
    boardSize: 3,
    boardCount: 1,
    allowSameElementOccurrence: false,
    seedScope: "shared",
    keepMarksOnSeedChange: false,
  },
  color: { default: { hiddenBoardBits: 0 }, colors: ["#fc5f5f", "#5661fb", "#befeee"] },
  marks: [[1, 2, 3, 0, 0, 0, 0, 0, 1]],
  customPoints: [],
};

// JSON 形式は旧 gameStatusSchema の素の JSON。後から足したフィールド (marks, customPoints) が無いものも含める
const jsonBase64 = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).toBase64();

export const legacyFixtures: LegacyFixture[] = [
  // 現行 encoder (v3)
  { name: "v3 normal", kind: "binary", raw: encodeToBase64Url(normalPainted) },
  { name: "v3 random 2 boards painted", kind: "binary", raw: encodeToBase64Url(randomPainted) },
  {
    name: "v3 random-square painted",
    kind: "binary",
    raw: encodeToBase64Url(randomSquarePainted),
  },
  // 手書きの v2: [ver, flags, size, seed, extra=0, colors=3 + RGB, marks boards=1, 疎, 9 マス, 2 マス塗り (0:色1, 4:色2), customPoints なし]
  {
    name: "v2 hand-written",
    kind: "binary",
    raw: toBase64Url([2, 0b00000000, 0b100, 5, 0, 3, ...RGB, 1, 2, 9, 2, 0, 1, 4, 2]),
  },
  // 手書きの v1: marks なし。flags = random(2 << 1) | boardCount 2 (1 << 3)
  {
    name: "v1 hand-written",
    kind: "binary",
    raw: toBase64Url([1, 0b00001100, 0b00010010, 0xb9, 0x60, 0, 3, ...RGB]),
  },
  {
    name: "json full",
    kind: "json",
    raw: jsonBase64(randomPainted),
  },
  {
    name: "json without marks / customPoints",
    kind: "json",
    raw: jsonBase64({
      seed: 31337,
      extraBoardSeeds: [],
      mode: {
        pointsCalculate: "count",
        cellSize: "random-square",
        boardSize: 4,
        boardCount: 1,
        allowSameElementOccurrence: false,
        seedScope: "shared",
        keepMarksOnSeedChange: false,
      },
      color: { default: { hiddenBoardBits: 0 }, colors: ["#fc5f5f"] },
    }),
  },
];
