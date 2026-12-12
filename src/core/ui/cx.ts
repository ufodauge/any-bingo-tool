/**
 * @example cx("a", false, "b") // => "a b"
 * @example cx("a", undefined, null) // => "a"
 * @example cx() // => ""
 */
export const cx = (...names: Array<string | false | null | undefined>): string =>
  names.filter(Boolean).join(" ");
