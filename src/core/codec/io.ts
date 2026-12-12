const VARINT_BYTES_MAX = 8;

export const bitLength = (n: number): number => (n <= 0 ? 0 : 32 - Math.clz32(n));

export type ByteWriter = {
  byte(n: number): void;
  varint(n: number): void;
  bytes(values: ArrayLike<number>): void;
  bits(values: readonly number[], width: number): void;
};

export type ByteWriterImpl = ByteWriter & { readonly written: number[] };

export type ByteReader = {
  byte(): number;
  varint(): number;
  bytes(length: number): Uint8Array;
  bits(count: number, width: number): number[];
  rest(): Uint8Array;
  readonly position: number;
  readonly done: boolean;
};

export const createByteWriter = (): ByteWriterImpl => {
  const written: number[] = [];

  const byte = (n: number): void => {
    if (!Number.isInteger(n) || n < 0 || n > 255) {
      throw new Error(`Byte out of range: ${n}`);
    }
    written.push(n);
  };

  const varint = (input: number): void => {
    if (!Number.isSafeInteger(input) || input < 0) {
      throw new Error(`Varint out of range: ${input}`);
    }
    let value = input;
    for (;;) {
      const low = value % 128;
      value = Math.floor(value / 128);
      if (value === 0) {
        written.push(low);
        return;
      }
      written.push(low | 0x80);
    }
  };

  const bits = (values: readonly number[], width: number): void => {
    const packed = Array.from<number>({ length: Math.ceil((values.length * width) / 8) }).fill(0);
    values.forEach((value, i) => {
      if (!Number.isInteger(value) || value < 0 || value >= 2 ** width) {
        throw new Error(`Value does not fit in ${width} bits: ${value}`);
      }
      for (let b = 0; b < width; b++) {
        if ((value >> b) & 1) {
          const pos = i * width + b;
          packed[pos >> 3]! |= 1 << (pos & 7);
        }
      }
    });
    written.push(...packed);
  };

  return {
    written,
    byte,
    varint,
    bytes: (values) => Array.from(values, byte),
    bits,
  };
};

export const createByteReader = (input: Uint8Array): ByteReader => {
  let position = 0;

  const take = (length: number): Uint8Array => {
    if (position + length > input.length) {
      throw new Error("Unexpected end of buffer");
    }
    const taken = input.subarray(position, position + length);
    position += length;
    return taken;
  };

  const byte = (): number => take(1)[0]!;

  const varint = (): number => {
    let result = 0;
    let multiplier = 1;
    for (let i = 0; i < VARINT_BYTES_MAX; i++) {
      const next = byte();
      result += (next & 0x7f) * multiplier;
      if ((next & 0x80) === 0) {
        if (!Number.isSafeInteger(result)) {
          throw new Error("Varint out of range");
        }
        return result;
      }
      multiplier *= 128;
    }
    throw new Error("Varint too long");
  };

  const bits = (count: number, width: number): number[] => {
    const packed = take(Math.ceil((count * width) / 8));
    return Array.from({ length: count }, (_, i) =>
      Array.from({ length: width }, (_, b) => {
        const pos = i * width + b;
        return ((packed[pos >> 3]! >> (pos & 7)) & 1) << b;
      }).reduce((sum, bit) => sum | bit, 0),
    );
  };

  return {
    byte,
    varint,
    bytes: (length) => take(length).slice(),
    bits,
    rest: () => take(input.length - position).slice(),
    get position() {
      return position;
    },
    get done() {
      return position >= input.length;
    },
  };
};
