// GameStatus をバイナリへ変換する (形式 v7)
//
// プラグインを足しても FORMAT_VERSION は上げない。core の固定ヘッダーの後ろに、
// プラグインごとのセクション (tag・長さ・本体) を並べる。
//
// レイアウト:
//   byte 0   バージョン (= 7)
//   byte 1   core のフラグ (下位 bit から)
//     bit 0     boardCount - 1
//     bit 1     allowSameElementOccurrence
//     bit 2     seedScope (0=shared, 1=per-board)
//     bit 3     keepRoundOnReseed
//     bit 4-6   boardSize - 3
//     bit 7     contents (0=seeded 種から決めた中身, 1=empty 空から始める)
//   varint   seed
//   varint   extraBoardSeeds の個数, 続けて各 seed (varint)
//   varint   palette の個数, 続けて各色 (RGB 3 byte, 持ち主のチーム 1 byte)
//     持ち主: 0 = なし, 1.. = チームの番号 (TEAM_COUNT_MAX まで)
//   varint   layoutTag
//   varint   ruleTag (ルールのプラグインの tag。0 = なし)
//   --- ここから末尾までセクションの列 ---
//   varint   tag
//   varint   本体の byte 数
//   本体     プラグインごとの形式 (各プラグインの state の codec 宣言)
//     - tag の昇順で書く。同じ tag が 2 回出たら URL 全体を不正とする
//     - 本体の encode 結果が empty() の encode 結果と同じなら書かない
//     - 知らない tag の本体は解釈せず Uint8Array のまま sections[tag] に持ち (byte をコピーする)、
//       書くときも tag の昇順で、知っているセクションと混ぜて、そのままの byte を書く
//       (長さ 0 の本体は書かない)。外部プラグインの状態 (tag 64..127) もこの形で持つ。無い tag は empty
//     - 本体の decode が throw するか、読んだ byte 数が長さと合わなければ、
//       そのセクションだけ empty にして続行する
//     - 長さが残りの byte 数を超えるときは、以降を読めないので URL 全体を不正とする
//   個数は COUNT_MAX (255) までで、それを超える入力は不正として読み込みを失敗させる
//   書き込みで範囲外の値に出会ったら throw する (URL は更新されない)
import {
  bitBool,
  bitEnum,
  bitStruct,
  bitUint,
  decodeFromBytes,
  encodeToBytes,
  list,
  merge,
  struct,
  uint,
  type Codec,
} from "@any-bingo/contract/codec/codec.ts";
import { colorToRgb, rgbToColor } from "@any-bingo/contract/codec/color.ts";
import { createByteReader, createByteWriter } from "@any-bingo/contract/codec/io.ts";
import { PLUGIN_TAG_MAX, PLUGIN_TAG_MIN, TEAM_COUNT_MAX } from "@any-bingo/contract/limits.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { TILE_CONTENTS } from "@any-bingo/contract/ports/board.ts";
import { elementsEqual, jsonEqual } from "@any-bingo/contract/util/equal.ts";

import type { Registry } from "#/registry.ts";
import { NO_RULE_TAG, type CoreStatus, type GameStatus, type PaletteEntry } from "#/status.ts";

export const FORMAT_VERSION = 7;

const COUNT_MAX = 255;
const BOARD_SIZE_MIN = 3;
const BOARD_SIZE_MAX = 9;

const normalizeSeed = (value: number): number =>
  Number.isFinite(value) ? Math.min(Math.abs(Math.trunc(value)), Number.MAX_SAFE_INTEGER) : 0;

const seed: Codec<number> = (() => {
  const exact = uint({ max: Number.MAX_SAFE_INTEGER });
  return {
    encode: (value, out) => exact.encode(normalizeSeed(value), out),
    decode: (input) => exact.decode(input),
  };
})();

const rgbColor: Codec<string> = {
  encode: (color, out) => out.bytes(colorToRgb(color)),
  decode: (input) => {
    const [r, g, b] = input.bytes(3);
    return rgbToColor(r!, g!, b!);
  },
};

const paletteEntry: Codec<PaletteEntry> = struct({
  color: rgbColor,
  owner: uint({ max: TEAM_COUNT_MAX }),
});

const coreCodec: Codec<CoreStatus> = merge(
  bitStruct({
    boardCount: bitEnum([1, 2] as const),
    allowSameElementOccurrence: bitBool,
    seedScope: bitEnum(["shared", "per-board"] as const),
    keepRoundOnReseed: bitBool,
    boardSize: bitUint({ min: BOARD_SIZE_MIN, max: BOARD_SIZE_MAX }),
    contents: bitEnum(TILE_CONTENTS),
  }),
  struct({
    seed,
    extraBoardSeeds: list(seed, { max: COUNT_MAX }),
    palette: list(paletteEntry, { max: COUNT_MAX }),
    layoutTag: uint({ min: PLUGIN_TAG_MIN, max: PLUGIN_TAG_MAX }),
    ruleTag: uint({ min: NO_RULE_TAG, max: PLUGIN_TAG_MAX }),
  }),
);

const CORE_KEYS = [
  "seed",
  "extraBoardSeeds",
  "boardSize",
  "boardCount",
  "seedScope",
  "keepRoundOnReseed",
  "allowSameElementOccurrence",
  "contents",
  "palette",
  "layoutTag",
  "ruleTag",
] as const satisfies readonly (keyof CoreStatus)[];

export const CHANGE_KIND_SEPARATOR = "+";

const sectionKind = (tag: number): string => `s${tag}`;

const opaqueEqual = (a: unknown, b: unknown): boolean =>
  elementsEqual(
    a instanceof Uint8Array ? a : new Uint8Array(),
    b instanceof Uint8Array ? b : new Uint8Array(),
  );

type SectionState = NonNullable<AnyPluginDefinition["state"]>;

type StatefulSection = { readonly tag: number; readonly state: SectionState };

type SectionBody = { readonly tag: number; readonly body: readonly number[] };

type DecodedSection =
  | { readonly kind: "decoded"; readonly value: unknown }
  | { readonly kind: "broken"; readonly error: unknown };

const decodeKnownSection = (state: SectionState, body: Uint8Array): DecodedSection => {
  try {
    return { kind: "decoded", value: decodeFromBytes(state.codec, body) };
  } catch (error) {
    return { kind: "broken", error };
  }
};

const statefulSectionsOf = (plugins: readonly AnyPluginDefinition[]): StatefulSection[] =>
  plugins
    .flatMap((p) =>
      p.state === undefined || p.tag === undefined ? [] : [{ tag: p.tag, state: p.state }],
    )
    .toSorted((a, b) => a.tag - b.tag);

export const createStatusCodec = ({ plugins }: Registry) => {
  const stateful = statefulSectionsOf(plugins);
  const byTag = new Map(stateful.map((section) => [section.tag, section.state]));
  const opaqueEntries = ({ sections }: GameStatus): [number, Uint8Array][] =>
    Object.entries(sections).flatMap(([tag, value]) =>
      value instanceof Uint8Array && !byTag.has(Number(tag)) ? [[Number(tag), value]] : [],
    );
  const emptyBodies = new Map(
    stateful.map(({ tag, state }) => [tag, encodeToBytes(state.codec, state.empty())] as const),
  );

  const knownSectionBodies = (status: GameStatus): SectionBody[] =>
    stateful.flatMap(({ tag, state }) => {
      const value = status.sections[tag];
      if (value === undefined) return [];
      const body = encodeToBytes(state.codec, value);
      return elementsEqual(body, emptyBodies.get(tag)!) ? [] : [{ tag, body }];
    });

  const opaqueSectionBodies = (status: GameStatus): SectionBody[] =>
    opaqueEntries(status)
      .filter(([, body]) => body.length > 0)
      .map(([tag, body]) => ({ tag, body: Array.from(body) }));

  const encode = (status: GameStatus): Uint8Array => {
    const out = createByteWriter();
    out.byte(FORMAT_VERSION);
    coreCodec.encode(status.core, out);
    const sections = [...knownSectionBodies(status), ...opaqueSectionBodies(status)].toSorted(
      (a, b) => a.tag - b.tag,
    );
    for (const { tag, body } of sections) {
      out.varint(tag);
      out.varint(body.length);
      out.bytes(body);
    }
    return Uint8Array.from(out.written);
  };

  const decode = (bytes: Uint8Array): GameStatus => {
    const input = createByteReader(bytes);
    const version = input.byte();
    if (version !== FORMAT_VERSION) {
      throw new Error(`Unsupported format version: ${version}`);
    }
    const core = coreCodec.decode(input);
    const sections: Record<number, unknown> = {};
    const seen = new Set<number>();
    while (!input.done) {
      const tag = input.varint();
      if (seen.has(tag)) {
        throw new Error(`Duplicate section: ${tag}`);
      }
      seen.add(tag);
      const body = input.bytes(input.varint());
      const state = byTag.get(tag);
      if (state === undefined) {
        sections[tag] = body;
        continue;
      }
      const decoded = decodeKnownSection(state, body);
      if (decoded.kind === "decoded") {
        sections[tag] = decoded.value;
      } else {
        console.error(decoded.error);
      }
    }
    return { core, sections };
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

  const coalescingKeys: ReadonlySet<string> = new Set([
    "seed",
    "extraBoardSeeds",
    "palette",
    ...plugins.flatMap((p) =>
      p.state?.coalesceRapidWrites === true && p.tag !== undefined ? [sectionKind(p.tag)] : [],
    ),
  ]);

  return {
    encode,
    decode,
    encodeToBase64Url: (status: GameStatus): string =>
      encode(status).toBase64({ alphabet: "base64url", omitPadding: true }),
    decodeFromBase64Url: (base64url: string): GameStatus =>
      decode(Uint8Array.fromBase64(base64url, { alphabet: "base64url" })),
    changeKind,
    coalescingKeys,
  };
};

export type StatusCodec = ReturnType<typeof createStatusCodec>;
