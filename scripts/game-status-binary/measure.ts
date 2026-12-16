import assert from "node:assert";

import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { createDefaultGameStatus, type GameStatus } from "@any-bingo/engine/status.ts";
import { customPointsPlugin } from "@any-bingo/plugin-custom-points/plugin.ts";
import { fillPlugin } from "@any-bingo/plugin-fill/plugin.ts";
import { layoutGridPlugin } from "@any-bingo/plugin-layout-grid/plugin.ts";
import { layoutShapePlugin } from "@any-bingo/plugin-layout-shape/plugin.ts";
import { fullShape } from "@any-bingo/plugin-layout-shape/shape.ts";
import { outlinePlugin } from "@any-bingo/plugin-outline/plugin.ts";
import { piecesPlugin } from "@any-bingo/plugin-pieces/plugin.ts";
import { wallsPlugin } from "@any-bingo/plugin-walls/plugin.ts";

import { statusCodec as gameStatusCodec } from "#/app/statusCodec.ts";

const PALETTE = [
  "#fc5f5f",
  "#5661fb",
  "#befeee",
  "#000000",
  "#ffffff",
  "#123abc",
  "#abcdef",
  "#112233",
];

const nineByNine = (): GameStatus => {
  const status = createDefaultGameStatus(layoutGridPlugin.tag!);
  status.core.seed = 123456;
  status.core.boardSize = 9;
  status.core.palette = PALETTE.slice(0, COLORS_MAX).map((color, i) => ({
    color,
    owner: i < 2 ? i + 1 : 0,
  }));
  return status;
};

const rowOf = (length: number, valueAt: (index: number) => number): number[] =>
  Array.from({ length }, (_, index) => valueAt(index));

const everyTile = (index: number) => ((index * 5) % COLORS_MAX) + 1;
const everyOther = (index: number) => (index % 2 === 0 ? everyTile(index) : 0);
const everyEighth = (index: number) => (index % 8 === 1 ? ((index >> 3) % COLORS_MAX) + 1 : 0);

const withSection = (status: GameStatus, tag: number, value: unknown): GameStatus => {
  status.sections[tag] = value;
  return status;
};

const filled = (valueAt: (index: number) => number): GameStatus =>
  withSection(nineByNine(), fillPlugin.tag!, [rowOf(81, valueAt)]);

const shaped = (): GameStatus => {
  const shape = fullShape(9, 9);
  for (const corner of [0, 8, 72, 80]) shape.present[corner] = 0;
  const status = withSection(nineByNine(), layoutShapePlugin.tag!, shape);
  status.core.layoutTag = layoutShapePlugin.tag!;
  return status;
};

const pieces = Array.from({ length: 8 }, (_, n) => ({
  key: (n * 10) % 81,
  icon: (7 + n * 11) % 89,
  color: n % 4,
}));

const samples: ReadonlyArray<readonly [label: string, status: GameStatus]> = [
  ["default (7x7, nothing painted)", createDefaultGameStatus(layoutGridPlugin.tag!)],
  ["9x9, 1 board, every tile painted", filled(everyTile)],
  ["9x9, 1 board, half painted", filled(everyOther)],
  ["9x9, 1 board, 10 tiles painted", filled(everyEighth)],
  [
    "9x9, 2 boards, every tile painted",
    withSection(nineByNine(), fillPlugin.tag!, [rowOf(81, everyTile), rowOf(81, everyTile)]),
  ],
  [
    "9x9, outline on 10 tiles",
    withSection(filled(everyTile), outlinePlugin.tag!, [rowOf(81, everyEighth)]),
  ],
  [
    "9x9, walls on 40 edges",
    withSection(nineByNine(), wallsPlugin.tag!, [rowOf(180, (index) => (index % 4 === 1 ? 1 : 0))]),
  ],
  ["9x9, 8 pieces", withSection(nineByNine(), piecesPlugin.tag!, [pieces])],
  ["9x9, shape with 4 corners missing", shaped()],
  ["custom points [3, -2]", withSection(nineByNine(), customPointsPlugin.tag!, [3, -2])],
];

const assertRoundTrip = (label: string, status: GameStatus): Uint8Array => {
  const bytes = gameStatusCodec.encode(status);
  assert.deepStrictEqual(
    Array.from(gameStatusCodec.encode(gameStatusCodec.decode(bytes))),
    Array.from(bytes),
    label,
  );
  assert.deepStrictEqual(gameStatusCodec.decode(bytes).core, status.core, label);
  return bytes;
};

const labelWidth = Math.max(...samples.map(([label]) => label.length));

for (const [label, status] of samples) {
  const bytes = assertRoundTrip(label, status);
  const url = gameStatusCodec.encodeToBase64Url(status);
  console.log(
    `${label.padEnd(labelWidth)}  ${String(bytes.length).padStart(4)} bytes  ?s= ${url.length} chars`,
  );
}
console.log("\nAll round-trips passed.");
