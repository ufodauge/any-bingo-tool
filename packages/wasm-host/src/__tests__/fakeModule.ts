import { encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { wireManifestCodec, type WireManifest } from "@any-bingo/contract/wire/manifest.ts";

const IO_POINTER = 1024;

const unsignedLeb = (value: number): number[] => {
  const low = value % 128;
  const rest = Math.floor(value / 128);
  return rest === 0 ? [low] : [low | 0x80, ...unsignedLeb(rest)];
};

const signedLeb = (value: number): number[] => {
  const low = value & 0x7f;
  const rest = value >> 7;
  const done = (rest === 0 && (low & 0x40) === 0) || (rest === -1 && (low & 0x40) !== 0);
  return done ? [low] : [low | 0x80, ...signedLeb(rest)];
};

const section = (id: number, body: number[]): number[] => [
  id,
  ...unsignedLeb(body.length),
  ...body,
];

const vector = (items: number[][]): number[] => [...unsignedLeb(items.length), ...items.flat()];

const name = (text: string): number[] => [
  ...unsignedLeb(text.length),
  ...Array.from(text, (c) => c.charCodeAt(0)),
];

const constBody = (value: number): number[] => {
  const body = [0x00, 0x41, ...signedLeb(value), 0x0b];
  return [...unsignedLeb(body.length), ...body];
};

const TRAP_BODY = [0x00, 0x00, 0x0b];

export type FakeCall =
  | { readonly kind: "result"; readonly length: number }
  | { readonly kind: "trap" };

export type FakeModuleInput = {
  readonly manifest: WireManifest;
  readonly abiVersion?: number;
  readonly ioCapacity?: number;
  readonly call?: FakeCall;
};

export const BASE_MANIFEST: WireManifest = {
  id: "fake",
  tag: 70,
  label: "fake",
  icon: "check",
  slot: undefined,
  enabledByDefault: undefined,
  conditions: [],
  state: undefined,
  local: undefined,
  consumes: [],
  layer: undefined,
  entries: [1],
  tools: [],
  settingsGroup: undefined,
};

const HEADER = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];

export const moduleWithImport = (): Uint8Array =>
  Uint8Array.from([
    ...HEADER,
    ...section(1, vector([[0x60, 0x00, 0x00]])),
    ...section(2, vector([[...name("env"), ...name("f"), 0x00, 0x00]])),
  ]);

export const fakeModule = ({
  manifest,
  abiVersion = 2,
  ioCapacity = 1024,
  call = { kind: "result", length: -1 },
}: FakeModuleInput): Uint8Array => {
  const manifestBytes = encodeToBytes(wireManifestCodec, manifest);
  const callBody =
    call.kind === "trap"
      ? [...unsignedLeb(TRAP_BODY.length), ...TRAP_BODY]
      : constBody(call.length);
  return Uint8Array.from([
    ...HEADER,
    ...section(
      1,
      vector([
        [0x60, 0x00, 0x01, 0x7f],
        [0x60, 0x02, 0x7f, 0x7f, 0x01, 0x7f],
      ]),
    ),
    ...section(3, vector([[0], [0], [0], [0], [1]])),
    ...section(5, vector([[0x00, 0x01]])),
    ...section(
      7,
      vector([
        [...name("memory"), 0x02, 0x00],
        [...name("abi_version"), 0x00, 0],
        [...name("io_ptr"), 0x00, 1],
        [...name("io_capacity"), 0x00, 2],
        [...name("manifest"), 0x00, 3],
        [...name("call"), 0x00, 4],
      ]),
    ),
    ...section(
      10,
      vector([
        constBody(abiVersion),
        constBody(IO_POINTER),
        constBody(ioCapacity),
        constBody(manifestBytes.length),
        callBody,
      ]),
    ),
    ...section(
      11,
      vector([
        [
          0x00,
          0x41,
          ...signedLeb(IO_POINTER),
          0x0b,
          ...unsignedLeb(manifestBytes.length),
          ...manifestBytes,
        ],
      ]),
    ),
  ]);
};
