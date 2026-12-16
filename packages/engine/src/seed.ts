const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** @example mixSeed([1, 2]) === mixSeed([1, 2]) // => true */
export const mixSeed = (parts: readonly number[]): number =>
  Array.from(new TextEncoder().encode(parts.join(","))).reduce(
    (hash, byte) => Math.imul(hash ^ byte, FNV_PRIME) >>> 0,
    FNV_OFFSET_BASIS,
  );
