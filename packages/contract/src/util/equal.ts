/**
 * @example jsonEqual({ a: [1] }, { a: [1] }) // => true
 * @example jsonEqual({ a: 1, b: 2 }, { b: 2, a: 1 }) // => false
 */
export const jsonEqual = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * @example elementsEqual([1, 2], Uint8Array.of(1, 2)) // => true
 * @example elementsEqual([1, 2], [1]) // => false
 */
export const elementsEqual = <T>(a: ArrayLike<T>, b: ArrayLike<T>): boolean =>
  a.length === b.length && Array.from(a).every((v, i) => v === b[i]);
