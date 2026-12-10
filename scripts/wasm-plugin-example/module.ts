const LABEL = "チェック";
const LABEL_BYTES = Array.from(new TextEncoder().encode(LABEL));
const LABEL_PTR = 1024;
const STATE_PTR = 2048;
const STATE_CAPACITY = 64;
const STATE_BYTES = 32;
const BOARD_SHIFT = 7;
const BIT_COUNT = 1 << (BOARD_SHIFT + 1);
const SCOPE_ROUND = 0;
const ABI_VERSION = 1;
const TAG = 64;
const RING_PALETTE_NUMBER = 1;

const BYTE_INDEX_SHIFT = 3;
const BIT_IN_BYTE_MASK = 7;
const PALETTE_SHIFT = 8;
const NO_TILE = -1;

const WASM_MAGIC_AND_VERSION = [0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0];
const SECTION = {
  type: 1,
  import: 2,
  function: 3,
  memory: 5,
  export: 7,
  code: 10,
  data: 11,
} as const;
const EXPORT_KIND = { function: 0, memory: 2 } as const;
const FUNC_TYPE_TAG = 0x60;
const IMPORT_KIND_GLOBAL = 3;
const BLOCK_VOID = 0x40;
const LIMITS_MIN_ONLY = 0;
const ACTIVE_DATA_SEGMENT = 0;
const MEMORY_MIN_PAGES = 1;

const I32 = 0x7f;
const OP = {
  end: 0x0b,
  if: 0x04,
  return: 0x0f,
  localGet: 0x20,
  localSet: 0x21,
  i32Load8U: 0x2d,
  i32Store8: 0x3a,
  i32Const: 0x41,
  i32GeU: 0x4f,
  i32And: 0x71,
  i32Xor: 0x73,
  i32Add: 0x6a,
  i32Mul: 0x6c,
  i32Shl: 0x74,
  i32ShrU: 0x76,
} as const;

const uleb = (value: number): number[] => {
  const low = value & 0x7f;
  const rest = value >>> 7;
  return rest === 0 ? [low] : [low | 0x80, ...uleb(rest)];
};

const sleb = (value: number): number[] => {
  const low = value & 0x7f;
  const rest = value >> 7;
  const done = (rest === 0 && (low & 0x40) === 0) || (rest === -1 && (low & 0x40) !== 0);
  return done ? [low] : [low | 0x80, ...sleb(rest)];
};

const vec = (items: readonly (readonly number[])[]): number[] => [
  ...uleb(items.length),
  ...items.flat(),
];

const sized = (bytes: readonly number[]): number[] => [...uleb(bytes.length), ...bytes];

const section = (id: number, body: readonly number[]): number[] => [id, ...sized(body)];

const name = (text: string): number[] => sized(Array.from(new TextEncoder().encode(text)));

const funcType = (params: number, results: number): number[] => [
  FUNC_TYPE_TAG,
  ...vec(Array.from({ length: params }, () => [I32])),
  ...vec(Array.from({ length: results }, () => [I32])),
];

const i32 = (value: number): number[] => [OP.i32Const, ...sleb(value)];
const get = (index: number): number[] => [OP.localGet, ...uleb(index)];
const set = (index: number): number[] => [OP.localSet, ...uleb(index)];
const memArg = (offset: number): number[] => [0, ...uleb(offset)];

const constantBody = (value: number): number[] => sized([0, ...i32(value), OP.end]);

const localsOfI32 = (count: number): number[] => (count === 0 ? [0] : [1, count, I32]);

const BOARD = 1;
const KEY = 2;

const DECORATE_PARAMS = 7;
const ON_TILE_PARAMS = 9;

const storeBitIndex = (local: number): number[] => [
  ...get(BOARD),
  ...i32(BOARD_SHIFT),
  OP.i32Shl,
  ...get(KEY),
  OP.i32Add,
  ...set(local),
];

const decorateBody = (): number[] => {
  const bitIndex = DECORATE_PARAMS;
  return sized([
    ...localsOfI32(1),
    ...storeBitIndex(bitIndex),
    ...get(bitIndex),
    ...i32(BYTE_INDEX_SHIFT),
    OP.i32ShrU,
    OP.i32Load8U,
    ...memArg(STATE_PTR),
    ...get(bitIndex),
    ...i32(BIT_IN_BYTE_MASK),
    OP.i32And,
    OP.i32ShrU,
    ...i32(1),
    OP.i32And,
    ...i32(PALETTE_SHIFT),
    OP.i32Shl,
    ...i32(RING_PALETTE_NUMBER),
    OP.i32Mul,
    OP.end,
  ]);
};

const onTileBody = (): number[] => {
  const bitIndex = ON_TILE_PARAMS;
  const byteAddress = ON_TILE_PARAMS + 1;
  return sized([
    ...localsOfI32(2),
    ...storeBitIndex(bitIndex),
    ...get(bitIndex),
    ...i32(BIT_COUNT),
    OP.i32GeU,
    OP.if,
    BLOCK_VOID,
    ...i32(NO_TILE),
    OP.return,
    OP.end,
    ...get(bitIndex),
    ...i32(BYTE_INDEX_SHIFT),
    OP.i32ShrU,
    ...set(byteAddress),
    ...get(byteAddress),
    ...get(byteAddress),
    OP.i32Load8U,
    ...memArg(STATE_PTR),
    ...i32(1),
    ...get(bitIndex),
    ...i32(BIT_IN_BYTE_MASK),
    OP.i32And,
    OP.i32Shl,
    OP.i32Xor,
    OP.i32Store8,
    ...memArg(STATE_PTR),
    ...i32(STATE_BYTES),
    OP.end,
  ]);
};

const constantExports = ({ abiVersion, tag }: ExampleOptions) =>
  [
    ["abi_version", abiVersion],
    ["tag", tag],
    ["scope", SCOPE_ROUND],
    ["label_ptr", LABEL_PTR],
    ["label_len", LABEL_BYTES.length],
    ["state_ptr", STATE_PTR],
    ["state_capacity", STATE_CAPACITY],
  ] as const;

const IMPORTED_GLOBAL = [...name("env"), ...name("g"), IMPORT_KIND_GLOBAL, I32, 0];

export type ExampleOptions = {
  readonly abiVersion: number;
  readonly tag: number;
  readonly withImport: boolean;
};

const DEFAULT_OPTIONS: ExampleOptions = { abiVersion: ABI_VERSION, tag: TAG, withImport: false };

const TYPE_CONSTANT = 0;
const TYPE_DECORATE = 1;
const TYPE_ON_TILE = 2;

export const buildExampleWasm = (overrides: Partial<ExampleOptions> = {}): Uint8Array => {
  const options = { ...DEFAULT_OPTIONS, ...overrides };
  const constants = constantExports(options);
  const functionExports = [
    ...constants.map(([exportName]) => exportName),
    "decorate",
    "on_tile",
  ].map((exportName, index) => ({ name: exportName, kind: EXPORT_KIND.function, index }));
  const exports = [{ name: "memory", kind: EXPORT_KIND.memory, index: 0 }, ...functionExports];
  return Uint8Array.from([
    ...WASM_MAGIC_AND_VERSION,
    ...section(
      SECTION.type,
      vec([funcType(0, 1), funcType(DECORATE_PARAMS, 1), funcType(ON_TILE_PARAMS, 1)]),
    ),
    ...(options.withImport ? section(SECTION.import, vec([IMPORTED_GLOBAL])) : []),
    ...section(
      SECTION.function,
      vec([...constants.map(() => uleb(TYPE_CONSTANT)), uleb(TYPE_DECORATE), uleb(TYPE_ON_TILE)]),
    ),
    ...section(SECTION.memory, vec([[LIMITS_MIN_ONLY, MEMORY_MIN_PAGES]])),
    ...section(
      SECTION.export,
      vec(exports.map((e) => [...name(e.name), e.kind, ...uleb(e.index)])),
    ),
    ...section(
      SECTION.code,
      vec([...constants.map(([, value]) => constantBody(value)), decorateBody(), onTileBody()]),
    ),
    ...section(
      SECTION.data,
      vec([[ACTIVE_DATA_SEGMENT, ...i32(LABEL_PTR), OP.end, ...sized(LABEL_BYTES)]]),
    ),
  ]);
};
