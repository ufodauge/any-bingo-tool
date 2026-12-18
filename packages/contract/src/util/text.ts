const encoder = new TextEncoder();

/**
 * @example truncateUtf8("abc", 2) // => "ab"
 * @example truncateUtf8("あいう", 7) // => "あい"
 * @example truncateUtf8("abc", 9) // => "abc"
 */
export const truncateUtf8 = (text: string, maxBytes: number): string => {
  let used = 0;
  let kept = "";
  for (const char of text) {
    used += encoder.encode(char).length;
    if (used > maxBytes) break;
    kept += char;
  }
  return kept;
};
