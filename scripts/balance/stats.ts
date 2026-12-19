/**
 * @example quantile([1, 2, 3, 4, 5], 0.5) // => 3
 * @example quantile([1, 2, 3, 4], 0.5) // => 2.5
 */
export const quantile = (values: readonly number[], fraction: number): number => {
  if (values.length === 0) return NaN;
  const sorted = values.toSorted((a, b) => a - b);
  const position = fraction * (sorted.length - 1);
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (position - lower);
};

export const sumOf = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0);

export const meanOf = (values: readonly number[]): number =>
  values.length === 0 ? NaN : sumOf(values) / values.length;

export const ratioOf = (part: number, whole: number): number => (whole === 0 ? NaN : part / whole);

/**
 * @example percent(0.4567) // => "45.7%"
 * @example percent(NaN) // => "-"
 */
export const percent = (fraction: number): string =>
  Number.isNaN(fraction) ? "-" : `${(fraction * 100).toFixed(1)}%`;

/**
 * @example fixed(12.345) // => "12.3"
 */
export const fixed = (value: number, digits = 1): string =>
  Number.isNaN(value) ? "-" : value.toFixed(digits);

/**
 * @example markdownTable(["a", "b"], [["1", "2"]]) // => "| a | b |\n| --- | --- |\n| 1 | 2 |"
 */
export const markdownTable = (
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string =>
  [headers, headers.map(() => "---"), ...rows].map((row) => `| ${row.join(" | ")} |`).join("\n");

export const groupCount = <T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, number> =>
  new Map([...Map.groupBy(items, keyOf)].map(([key, group]) => [key, group.length]));
