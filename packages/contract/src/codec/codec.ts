import {
  bitLength,
  createByteReader,
  createByteWriter,
  type ByteReader,
  type ByteWriter,
} from "#/codec/io.ts";

export type Codec<T> = {
  encode(value: T, out: ByteWriter): void;
  decode(input: ByteReader): T;
};

export type Infer<C> = C extends Codec<infer T> ? T : never;

type Fields = Record<string, Codec<unknown>>;

type InferFields<F extends Fields> = { [K in keyof F]: Infer<F[K]> };

export const encodeToBytes = <T>(codec: Codec<T>, value: T): number[] => {
  const out = createByteWriter();
  codec.encode(value, out);
  return out.written;
};

export const decodeFromBytes = <T>(codec: Codec<T>, bytes: Uint8Array): T => {
  const input = createByteReader(bytes);
  const value = codec.decode(input);
  if (!input.done) {
    throw new Error("Trailing bytes after the value");
  }
  return value;
};

export const assertInRange = (value: number, min: number, max: number): void => {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Out of range ${min}..${max}: ${value}`);
  }
};

export const uint = ({ min = 0, max }: { min?: number; max: number }): Codec<number> => ({
  encode: (value, out) => {
    assertInRange(value, min, max);
    out.varint(value - min);
  },
  decode: (input) => {
    const value = input.varint() + min;
    assertInRange(value, min, max);
    return value;
  },
});

const zigzag = (value: number): number => (value >= 0 ? value * 2 : -value * 2 - 1);
const unzigzag = (value: number): number => (value % 2 === 0 ? value / 2 : -(value + 1) / 2);

export const int = ({ max }: { max: number }): Codec<number> => ({
  encode: (value, out) => {
    assertInRange(value, -max, max);
    out.varint(zigzag(value));
  },
  decode: (input) => {
    const value = unzigzag(input.varint());
    assertInRange(value, -max, max);
    return value;
  },
});

export const enumOf = <const T>(values: readonly T[]): Codec<T> => ({
  encode: (value, out) => {
    const index = values.indexOf(value);
    if (index < 0) {
      throw new Error(`Not one of the values: ${String(value)}`);
    }
    out.byte(index);
  },
  decode: (input) => {
    const index = input.byte();
    if (index >= values.length) {
      throw new Error(`Index out of range: ${index}`);
    }
    return values[index]!;
  },
});

export const bool: Codec<boolean> = {
  encode: (value, out) => out.byte(value ? 1 : 0),
  decode: (input) => {
    const byte = input.byte();
    if (byte > 1) {
      throw new Error(`Not a boolean: ${byte}`);
    }
    return byte === 1;
  },
};

export const restBytes: Codec<Uint8Array> = {
  encode: (value, out) => out.bytes(value),
  decode: (input) => input.rest(),
};

/**
 * @example list(uint({ max: 9 }), { max: 4, omitTrailing: (n) => n === 0 }) // encodes [3, 0, 0] as [1, 3]
 */
export const list = <T>(
  item: Codec<T>,
  { max, omitTrailing }: { max: number; omitTrailing?: (item: T) => boolean },
): Codec<T[]> => {
  const length = uint({ max });
  return {
    encode: (values, out) => {
      assertInRange(values.length, 0, max);
      const written =
        omitTrailing === undefined
          ? values
          : values.slice(0, values.findLastIndex((value) => !omitTrailing(value)) + 1);
      length.encode(written.length, out);
      for (const value of written) item.encode(value, out);
    },
    decode: (input) => Array.from({ length: length.decode(input) }, () => item.decode(input)),
  };
};

export const struct = <F extends Fields>(fields: F): Codec<InferFields<F>> => {
  const entries = Object.entries(fields);
  return {
    encode: (value, out) => {
      for (const [key, field] of entries) {
        field.encode((value as Record<string, unknown>)[key], out);
      }
    },
    decode: (input) =>
      Object.fromEntries(
        entries.map(([key, field]) => [key, field.decode(input)]),
      ) as InferFields<F>,
  };
};

export const withTail = <H extends object, T extends object>(
  head: Codec<H>,
  tail: (head: H) => Codec<T>,
): Codec<H & T> => ({
  encode: (value, out) => {
    head.encode(value, out);
    tail(value).encode(value, out);
  },
  decode: (input) => {
    const decodedHead = head.decode(input);
    return { ...decodedHead, ...tail(decodedHead).decode(input) };
  },
});

export const merge = <A extends object, B extends object>(a: Codec<A>, b: Codec<B>): Codec<A & B> =>
  withTail(a, () => b);

export const bitArray = ({
  width,
  length,
}: {
  width: number;
  length: number;
}): Codec<number[]> => ({
  encode: (values, out) => {
    if (values.length !== length) {
      throw new Error(`Expected ${length} values: ${values.length}`);
    }
    out.bits(values, width);
  },
  decode: (input) => input.bits(length, width),
});

export type BitField<T> = {
  readonly width: number;
  toBits(value: T): number;
  fromBits(bits: number): T;
};

type InferBitFields<F extends Record<string, BitField<unknown>>> = {
  [K in keyof F]: F[K] extends BitField<infer T> ? T : never;
};

export const bitUint = ({ min = 0, max }: { min?: number; max: number }): BitField<number> => ({
  width: bitLength(max - min),
  toBits: (value) => {
    assertInRange(value, min, max);
    return value - min;
  },
  fromBits: (bits) => {
    assertInRange(bits + min, min, max);
    return bits + min;
  },
});

export const bitBool: BitField<boolean> = {
  width: 1,
  toBits: (value) => (value ? 1 : 0),
  fromBits: (bits) => bits === 1,
};

export const bitEnum = <const T>(values: readonly T[]): BitField<T> => ({
  width: bitLength(values.length - 1),
  toBits: (value) => {
    const index = values.indexOf(value);
    if (index < 0) {
      throw new Error(`Not one of the values: ${String(value)}`);
    }
    return index;
  },
  fromBits: (bits) => {
    if (bits >= values.length) {
      throw new Error(`Index out of range: ${bits}`);
    }
    return values[bits]!;
  },
});

export const bitStruct = <F extends Record<string, BitField<unknown>>>(
  fields: F,
): Codec<InferBitFields<F>> => {
  const entries = Object.entries(fields);
  const byteLength = Math.ceil(entries.reduce((sum, [, field]) => sum + field.width, 0) / 8);
  return {
    encode: (value, out) => {
      const packed = entries.reduce(
        ({ bits, shift }, [key, field]) => ({
          bits: bits + field.toBits((value as Record<string, unknown>)[key]) * 2 ** shift,
          shift: shift + field.width,
        }),
        { bits: 0, shift: 0 },
      ).bits;
      out.bytes(Array.from({ length: byteLength }, (_, i) => Math.floor(packed / 256 ** i) % 256));
    },
    decode: (input) => {
      const packed = Array.from(input.bytes(byteLength)).reduce(
        (sum, byte, i) => sum + byte * 256 ** i,
        0,
      );
      return Object.fromEntries(
        entries.map(([key, field], i) => {
          const shift = entries.slice(0, i).reduce((sum, [, before]) => sum + before.width, 0);
          return [key, field.fromBits(Math.floor(packed / 2 ** shift) % 2 ** field.width)];
        }),
      ) as InferBitFields<F>;
    },
  };
};

export const refine = <T>(
  codec: Codec<T>,
  isValid: (value: T) => boolean,
  message: string,
): Codec<T> => {
  const checked = (value: T): T => {
    if (!isValid(value)) {
      throw new Error(message);
    }
    return value;
  };
  return {
    encode: (value, out) => codec.encode(checked(value), out),
    decode: (input) => checked(codec.decode(input)),
  };
};

export const sizedBytes = ({ max }: { max: number }): Codec<Uint8Array> => {
  const length = uint({ max });
  return {
    encode: (value, out) => {
      length.encode(value.length, out);
      out.bytes(value);
    },
    decode: (input) => input.bytes(length.decode(input)),
  };
};

export const utf8 = ({ maxBytes }: { maxBytes: number }): Codec<string> => {
  const bytes = sizedBytes({ max: maxBytes });
  return {
    encode: (value, out) => bytes.encode(new TextEncoder().encode(value), out),
    decode: (input) => new TextDecoder("utf-8", { fatal: true }).decode(bytes.decode(input)),
  };
};

export const optional = <T>(codec: Codec<T>): Codec<T | undefined> => ({
  encode: (value, out) => {
    out.byte(value === undefined ? 0 : 1);
    if (value !== undefined) codec.encode(value, out);
  },
  decode: (input) => {
    const present = bool.decode(input);
    return present ? codec.decode(input) : undefined;
  },
});

type VariantFields = Record<string, Fields>;

type InferVariants<V extends VariantFields> = {
  [K in keyof V & string]: { readonly kind: K } & InferFields<V[K]>;
}[keyof V & string];

export const union = <V extends VariantFields>(variants: V): Codec<InferVariants<V>> => {
  const kinds = Object.keys(variants);
  const bodies = Object.fromEntries(kinds.map((kind) => [kind, struct(variants[kind]!)]));
  const kindCodec = enumOf(kinds);
  return {
    encode: (value, out) => {
      kindCodec.encode(value.kind, out);
      bodies[value.kind]!.encode(value, out);
    },
    decode: (input) => {
      const kind = kindCodec.decode(input);
      return { kind, ...bodies[kind]!.decode(input) } as InferVariants<V>;
    },
  };
};
