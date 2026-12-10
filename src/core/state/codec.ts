// GameStatus をバイナリへ変換する (形式 v4)
//
// プラグインを足しても FORMAT_VERSION は上げない。core の固定ヘッダーの後ろに、
// プラグインごとのセクション (tag・長さ・本体) を並べる。v1〜v3 は legacy/ が読み込みだけを持つ。
//
// レイアウト:
//   byte 0   バージョン (= 4)
//   byte 1   フラグ
//     bit 0     boardCount - 1
//     bit 1     allowSameElementOccurrence
//     bit 2     seedScope (0=shared, 1=per-board)
//     bit 3     keepRoundOnReseed
//     bit 4-7   予約 (書き込みは 0、読み込みは無視)
//   byte 2   サイズ
//     bit 0-2   boardSize - 3
//     bit 3-7   予約 (書き込みは 0、読み込みは無視)
//   varint   seed
//   varint   extraBoardSeeds の個数, 続けて各 seed (varint)
//   varint   palette の個数, 続けて各色 (RGB 3 byte)
//   varint   layoutTag
//   --- ここから末尾までセクションの列 ---
//   varint   tag
//   varint   本体の byte 数
//   本体     プラグインごとの形式 (各プラグインの codec の先頭コメントに記す)
//     - tag の昇順で書く。同じ tag が 2 回出たら URL 全体を不正とする
//     - 本体の encode 結果が empty() の encode 結果と同じなら書かない
//     - 知らない tag は本体ごと読み飛ばして捨てる。無い tag は empty
//     - 本体の decode が throw するか、読んだ byte 数が長さと合わなければ、
//       そのセクションだけ empty にして続行する
//     - 長さが残りの byte 数を超えるときは、以降を読めないので URL 全体を不正とする
//   個数は COUNT_MAX (255) までで、それを超える入力は不正として読み込みを失敗させる
//
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import * as vb from "valibot";

import {
  colorToRgb,
  decodeVarint,
  encodeVarint,
  readByte,
  rgbToColor,
  type Cursor,
} from "../codec/bytes.ts";
import { assertUniquePlugins, type ErasedPlugin } from "../plugin/definePlugin.ts";
import { createReader, createWriter } from "./spec.ts";
import { coreStatusSchema, type BoardCount, type CoreStatus, type GameStatus } from "./status.ts";

export const FORMAT_VERSION = 4;

const COUNT_MAX = 255;
const BOARD_SIZE_MIN = 3;

const SEED_SCOPES: CoreStatus["seedScope"][] = ["shared", "per-board"];

const decodeCount = (bytes: Uint8Array, cursor: Cursor, label: string): number => {
  const count = decodeVarint(bytes, cursor, label);
  if (count > COUNT_MAX) {
    throw new Error(`Too many items (${label}): ${count}`);
  }
  return count;
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const bytesEqual = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

const CORE_KEYS = [
  "seed",
  "extraBoardSeeds",
  "boardSize",
  "boardCount",
  "seedScope",
  "keepRoundOnReseed",
  "allowSameElementOccurrence",
  "palette",
  "layoutTag",
] as const satisfies readonly (keyof CoreStatus)[];

export const sectionKind = (tag: number): string => `s${tag}`;

/** 連続入力を 1 件の undo にまとめてよい項目のキー */
export const createCoalescingKeys = (plugins: readonly ErasedPlugin[]): ReadonlySet<string> =>
  new Set([
    "seed",
    "extraBoardSeeds",
    "palette",
    ...plugins.flatMap((p) =>
      p.state?.coalesce && p.tag !== undefined ? [sectionKind(p.tag)] : [],
    ),
  ]);

export const createGameStatusCodec = (plugins: readonly ErasedPlugin[]) => {
  assertUniquePlugins(plugins);
  const stateful = plugins
    .flatMap((p) =>
      p.state === undefined || p.tag === undefined ? [] : [{ tag: p.tag, state: p.state }],
    )
    .toSorted((a, b) => a.tag - b.tag);
  const byTag = new Map(stateful.map((p) => [p.tag, p.state]));

  // empty と同じ本体は書かないので、比較用に一度だけ encode しておく
  const emptyBodies = new Map(
    stateful.map(({ tag, state }) => {
      const w = createWriter();
      state.encode(state.empty(), w);
      return [tag, w.bytes] as const;
    }),
  );

  const encode = (status: GameStatus): Uint8Array => {
    const { core } = status;
    if (core.extraBoardSeeds.length > COUNT_MAX || core.palette.length > COUNT_MAX) {
      throw new Error("Too many items");
    }
    if (!Number.isInteger(core.layoutTag) || core.layoutTag < 0) {
      throw new Error(`Invalid layoutTag: ${core.layoutTag}`);
    }

    const flags =
      ((core.boardCount - 1) & 0b1) |
      ((core.allowSameElementOccurrence ? 1 : 0) << 1) |
      (SEED_SCOPES.indexOf(core.seedScope) << 2) |
      ((core.keepRoundOnReseed ? 1 : 0) << 3);
    const size = (core.boardSize - BOARD_SIZE_MIN) & 0b111;

    const out: number[] = [FORMAT_VERSION, flags, size];
    encodeVarint(core.seed, out);
    encodeVarint(core.extraBoardSeeds.length, out);
    for (const seed of core.extraBoardSeeds) {
      encodeVarint(seed, out);
    }
    encodeVarint(core.palette.length, out);
    for (const c of core.palette) {
      out.push(...colorToRgb(c));
    }
    encodeVarint(core.layoutTag, out);

    for (const { tag, state } of stateful) {
      const value = status.sections[tag];
      if (value === undefined) continue;
      const w = createWriter();
      state.encode(value, w);
      if (bytesEqual(w.bytes, emptyBodies.get(tag)!)) continue;
      encodeVarint(tag, out);
      encodeVarint(w.bytes.length, out);
      for (const b of w.bytes) out.push(b);
    }
    return Uint8Array.from(out);
  };

  const decode = (bytes: Uint8Array): GameStatus => {
    const cursor: Cursor = { pos: 0 };

    const version = readByte(bytes, cursor, "version");
    if (version !== FORMAT_VERSION) {
      throw new Error(`Unsupported format version: ${version}`);
    }
    const flags = readByte(bytes, cursor, "flags");
    const size = readByte(bytes, cursor, "size");

    const seed = decodeVarint(bytes, cursor, "seed");

    const extraBoardSeeds: number[] = [];
    const extraCount = decodeCount(bytes, cursor, "extraBoardSeeds");
    for (let i = 0; i < extraCount; i++) {
      extraBoardSeeds.push(decodeVarint(bytes, cursor, "extraBoardSeed"));
    }

    const palette: string[] = [];
    const colorCount = decodeCount(bytes, cursor, "palette");
    for (let i = 0; i < colorCount; i++) {
      const r = readByte(bytes, cursor, "color");
      const g = readByte(bytes, cursor, "color");
      const b = readByte(bytes, cursor, "color");
      palette.push(rgbToColor(r, g, b));
    }

    const layoutTag = decodeVarint(bytes, cursor, "layoutTag");

    const core = vb.parse(coreStatusSchema, {
      seed,
      extraBoardSeeds,
      boardSize: (size & 0b111) + BOARD_SIZE_MIN,
      boardCount: ((flags & 0b1) + 1) as BoardCount,
      seedScope: SEED_SCOPES[(flags >> 2) & 0b1]!,
      keepRoundOnReseed: ((flags >> 3) & 0b1) === 1,
      allowSameElementOccurrence: ((flags >> 1) & 0b1) === 1,
      palette,
      layoutTag,
    });

    const sections: Record<number, unknown> = {};
    const seen = new Set<number>();
    while (cursor.pos < bytes.length) {
      const tag = decodeVarint(bytes, cursor, "section tag");
      const length = decodeVarint(bytes, cursor, "section length");
      if (cursor.pos + length > bytes.length) {
        throw new Error(`Section ${tag} is longer than the rest of the buffer`);
      }
      if (seen.has(tag)) {
        throw new Error(`Duplicate section: ${tag}`);
      }
      seen.add(tag);
      const body = bytes.subarray(cursor.pos, cursor.pos + length);
      cursor.pos += length;

      const state = byTag.get(tag);
      if (state === undefined) continue;
      try {
        const reader = createReader(body);
        const value = state.decode(reader);
        if (!reader.done) {
          throw new Error(`Section ${tag}: length does not match the body`);
        }
        const parsed = vb.safeParse(state.schema, value);
        if (!parsed.success) {
          throw new Error(`Section ${tag}: invalid state`);
        }
        sections[tag] = parsed.output;
      } catch (error) {
        // 壊れたセクションだけを empty に戻し、他のセクションは活かす
        console.error(error);
      }
    }

    return { core, sections };
  };

  /** 前後の状態の差を表すキーの列 ("a+b")。core のフィールド名と s<tag> を並べる */
  const changeKind = (prev: GameStatus, next: GameStatus): string => {
    const keys: string[] = CORE_KEYS.filter((key) => !same(prev.core[key], next.core[key]));
    for (const { tag, state } of stateful) {
      const a = prev.sections[tag] ?? state.empty();
      const b = next.sections[tag] ?? state.empty();
      if (!same(a, b)) keys.push(sectionKind(tag));
    }
    return keys.join("+");
  };

  return {
    encode,
    decode,
    encodeToBase64Url: (status: GameStatus): string =>
      encode(status).toBase64({ alphabet: "base64url", omitPadding: true }),
    decodeFromBase64Url: (base64url: string): GameStatus =>
      decode(Uint8Array.fromBase64(base64url, { alphabet: "base64url" })),
    changeKind,
    coalescingKeys: createCoalescingKeys(plugins),
  };
};

export type GameStatusCodec = ReturnType<typeof createGameStatusCodec>;
