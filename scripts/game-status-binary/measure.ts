import assert from "node:assert";

import { COLORS_MAX } from "@any-bingo/contract/limits.ts";

import { gameStatusCodec } from "#/app/codecRegistry.ts";
import { createDefaultGameStatus, type GameStatus } from "#/core/state/status.ts";
import { customPointsDef } from "#/plugins/custom-points/def.ts";
import { fillDef } from "#/plugins/fill/def.ts";
import { layoutGridDef } from "#/plugins/layout-grid/def.ts";
import { layoutShapeDef } from "#/plugins/layout-shape/def.ts";
import { fullShape } from "#/plugins/layout-shape/shape.ts";
import { outlineDef } from "#/plugins/outline/def.ts";
import { piecesDef } from "#/plugins/pieces/def.ts";
import { wallsDef } from "#/plugins/walls/def.ts";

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
  const status = createDefaultGameStatus(layoutGridDef.tag!);
  status.core.seed = 123456;
  status.core.boardSize = 9;
  status.core.palette = PALETTE.slice(0, COLORS_MAX);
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
  withSection(nineByNine(), fillDef.tag!, [rowOf(81, valueAt)]);

const shaped = (): GameStatus => {
  const shape = fullShape(9, 9);
  for (const corner of [0, 8, 72, 80]) shape.present[corner] = 0;
  const status = withSection(nineByNine(), layoutShapeDef.tag!, shape);
  status.core.layoutTag = layoutShapeDef.tag!;
  return status;
};

const pieces = Array.from({ length: 8 }, (_, n) => ({
  key: (n * 10) % 81,
  icon: (7 + n * 11) % 89,
  color: n % 4,
}));

const samples: ReadonlyArray<readonly [label: string, status: GameStatus]> = [
  ["default (7x7, nothing painted)", createDefaultGameStatus(layoutGridDef.tag!)],
  ["9x9, 1 board, every tile painted", filled(everyTile)],
  ["9x9, 1 board, half painted", filled(everyOther)],
  ["9x9, 1 board, 10 tiles painted", filled(everyEighth)],
  [
    "9x9, 2 boards, every tile painted",
    withSection(nineByNine(), fillDef.tag!, [rowOf(81, everyTile), rowOf(81, everyTile)]),
  ],
  [
    "9x9, outline on 10 tiles",
    withSection(filled(everyTile), outlineDef.tag!, [rowOf(81, everyEighth)]),
  ],
  [
    "9x9, walls on 40 edges",
    withSection(nineByNine(), wallsDef.tag!, [rowOf(180, (index) => (index % 4 === 1 ? 1 : 0))]),
  ],
  ["9x9, 8 pieces", withSection(nineByNine(), piecesDef.tag!, [pieces])],
  ["9x9, shape with 4 corners missing", shaped()],
  ["custom points [3, -2]", withSection(nineByNine(), customPointsDef.tag!, [3, -2])],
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
