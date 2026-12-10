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
//     - 知らない tag の本体は解釈せず Uint8Array のまま sections[tag] に持ち (byte をコピーする)、
//       書くときも tag の昇順で、知っているセクションと混ぜて、そのままの byte を書く
//       (長さ 0 の本体は書かない)。外部プラグインの状態 (tag 64..127) もこの形で持つ。無い tag は empty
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
import { createReader, createWriter, type StateSpec } from "./spec.ts";
import { coreStatusSchema, type BoardCount, type CoreStatus, type GameStatus } from "./status.ts";

export const FORMAT_VERSION = 4;

const COUNT_MAX = 255;
const BOARD_SIZE_MIN = 3;

const SEED_SCOPES: CoreStatus["seedScope"][] = ["shared", "per-board"];

type CoreFlags = Pick<
  CoreStatus,
  "boardCount" | "allowSameElementOccurrence" | "seedScope" | "keepRoundOnReseed"
>;

const packFlags = (core: CoreFlags): number =>
  ((core.boardCount - 1) & 0b1) |
  ((core.allowSameElementOccurrence ? 1 : 0) << 1) |
  (SEED_SCOPES.indexOf(core.seedScope) << 2) |
  ((core.keepRoundOnReseed ? 1 : 0) << 3);

const unpackFlags = (flags: number): CoreFlags => ({
  boardCount: ((flags & 0b1) + 1) as BoardCount,
  allowSameElementOccurrence: ((flags >> 1) & 0b1) === 1,
  seedScope: SEED_SCOPES[(flags >> 2) & 0b1]!,
  keepRoundOnReseed: ((flags >> 3) & 0b1) === 1,
});

const decodeCount = (bytes: Uint8Array, cursor: Cursor, label: string): number => {
  const count = decodeVarint(bytes, cursor, label);
  if (count > COUNT_MAX) {
    throw new Error(`Too many items (${label}): ${count}`);
  }
  return count;
};

const decodeList = <T>(
  bytes: Uint8Array,
  cursor: Cursor,
  label: string,
  decodeItem: () => T,
): T[] => Array.from({ length: decodeCount(bytes, cursor, label) }, decodeItem);

const jsonEqual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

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

const opaqueEqual = (a: unknown, b: unknown): boolean => {
  const x = a instanceof Uint8Array ? a : new Uint8Array();
  const y = b instanceof Uint8Array ? b : new Uint8Array();
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

export const CHANGE_KIND_SEPARATOR = "+";

export const sectionKind = (tag: number): string => `s${tag}`;

export const createCoalescingKeys = (plugins: readonly ErasedPlugin[]): ReadonlySet<string> =>
  new Set([
    "seed",
    "extraBoardSeeds",
    "palette",
    ...plugins.flatMap((p) =>
      p.state?.coalesce && p.tag !== undefined ? [sectionKind(p.tag)] : [],
    ),
  ]);

type SectionBody = { tag: number; body: readonly number[] };

type DecodedSection = { kind: "decoded"; value: unknown } | { kind: "broken"; error: unknown };

const decodeKnownSection = (
  tag: number,
  state: StateSpec<unknown>,
  body: Uint8Array,
): DecodedSection => {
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
    return { kind: "decoded", value: parsed.output };
  } catch (error) {
    return { kind: "broken", error };
  }
};

const encodeCore = (core: CoreStatus): number[] => {
  if (core.extraBoardSeeds.length > COUNT_MAX || core.palette.length > COUNT_MAX) {
    throw new Error("Too many items");
  }
  if (!Number.isInteger(core.layoutTag) || core.layoutTag < 0) {
    throw new Error(`Invalid layoutTag: ${core.layoutTag}`);
  }

  const out: number[] = [
    FORMAT_VERSION,
    packFlags(core),
    (core.boardSize - BOARD_SIZE_MIN) & 0b111,
  ];
  encodeVarint(core.seed, out);
  encodeVarint(core.extraBoardSeeds.length, out);
  for (const seed of core.extraBoardSeeds) {
    encodeVarint(seed, out);
  }
  encodeVarint(core.palette.length, out);
  for (const color of core.palette) {
    out.push(...colorToRgb(color));
  }
  encodeVarint(core.layoutTag, out);
  return out;
};

const decodeCore = (bytes: Uint8Array, cursor: Cursor): CoreStatus => {
  const version = readByte(bytes, cursor, "version");
  if (version !== FORMAT_VERSION) {
    throw new Error(`Unsupported format version: ${version}`);
  }
  const flags = readByte(bytes, cursor, "flags");
  const size = readByte(bytes, cursor, "size");

  const seed = decodeVarint(bytes, cursor, "seed");
  const extraBoardSeeds = decodeList(bytes, cursor, "extraBoardSeeds", () =>
    decodeVarint(bytes, cursor, "extraBoardSeed"),
  );
  const palette = decodeList(bytes, cursor, "palette", () =>
    rgbToColor(
      readByte(bytes, cursor, "color"),
      readByte(bytes, cursor, "color"),
      readByte(bytes, cursor, "color"),
    ),
  );
  const layoutTag = decodeVarint(bytes, cursor, "layoutTag");

  return vb.parse(coreStatusSchema, {
    seed,
    extraBoardSeeds,
    boardSize: (size & 0b111) + BOARD_SIZE_MIN,
    ...unpackFlags(flags),
    palette,
    layoutTag,
  });
};

export const createGameStatusCodec = (plugins: readonly ErasedPlugin[]) => {
  assertUniquePlugins(plugins);
  const stateful = plugins
    .flatMap((p) =>
      p.state === undefined || p.tag === undefined ? [] : [{ tag: p.tag, state: p.state }],
    )
    .toSorted((a, b) => a.tag - b.tag);
  const byTag = new Map(stateful.map((p) => [p.tag, p.state]));
  const opaqueEntries = ({ sections }: GameStatus): [number, Uint8Array][] =>
    Object.entries(sections).flatMap(([tag, value]) =>
      value instanceof Uint8Array && !byTag.has(Number(tag)) ? [[Number(tag), value]] : [],
    );

  const emptyBodies = new Map(
    stateful.map(({ tag, state }) => {
      const w = createWriter();
      state.encode(state.empty(), w);
      return [tag, w.bytes] as const;
    }),
  );

  const knownSectionBodies = (status: GameStatus): SectionBody[] =>
    stateful.flatMap(({ tag, state }) => {
      const value = status.sections[tag];
      if (value === undefined) return [];
      const w = createWriter();
      state.encode(value, w);
      return bytesEqual(w.bytes, emptyBodies.get(tag)!) ? [] : [{ tag, body: w.bytes }];
    });

  const opaqueSectionBodies = (status: GameStatus): SectionBody[] =>
    opaqueEntries(status)
      .filter(([, body]) => body.length > 0)
      .map(([tag, body]) => ({ tag, body: Array.from(body) }));

  const encode = (status: GameStatus): Uint8Array => {
    const out = encodeCore(status.core);
    const sections = [...knownSectionBodies(status), ...opaqueSectionBodies(status)].toSorted(
      (a, b) => a.tag - b.tag,
    );
    for (const { tag, body } of sections) {
      encodeVarint(tag, out);
      encodeVarint(body.length, out);
      for (const b of body) out.push(b);
    }
    return Uint8Array.from(out);
  };

  const decodeSections = (bytes: Uint8Array, cursor: Cursor): Record<number, unknown> => {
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
      if (state === undefined) {
        sections[tag] = body.slice();
        continue;
      }
      const decoded = decodeKnownSection(tag, state, body);
      if (decoded.kind === "decoded") {
        sections[tag] = decoded.value;
      } else {
        console.error(decoded.error);
      }
    }
    return sections;
  };

  const decode = (bytes: Uint8Array): GameStatus => {
    const cursor: Cursor = { pos: 0 };
    const core = decodeCore(bytes, cursor);
    return { core, sections: decodeSections(bytes, cursor) };
  };

  const changeKind = (prev: GameStatus, next: GameStatus): string => {
    const changedCore = CORE_KEYS.filter((key) => !jsonEqual(prev.core[key], next.core[key]));
    const changedKnown = stateful
      .filter(
        ({ tag, state }) =>
          !jsonEqual(prev.sections[tag] ?? state.empty(), next.sections[tag] ?? state.empty()),
      )
      .map(({ tag }) => sectionKind(tag));
    const opaqueTags = new Set([
      ...opaqueEntries(prev).map(([tag]) => tag),
      ...opaqueEntries(next).map(([tag]) => tag),
    ]);
    const changedOpaque = [...opaqueTags]
      .toSorted((a, b) => a - b)
      .filter((tag) => !opaqueEqual(prev.sections[tag], next.sections[tag]))
      .map(sectionKind);
    return [...changedCore, ...changedKnown, ...changedOpaque].join(CHANGE_KIND_SEPARATOR);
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
