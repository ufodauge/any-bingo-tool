// ⋯ メニューの「塗る」で、どのタイルを塗るかを決める純関数。
// タイルは anchor (塗りの行のキー) で表し、row は塗りの行 (キー -> 値、0 = 未塗り)

/** `candidates` のうち未塗りのものだけを返す */
export const filterUnpainted = (row: readonly number[], candidates: readonly number[]): number[] =>
  candidates.filter((key) => row[key] === 0);

/**
 * `candidates` から重複なしでランダムに最大 `count` 個選ぶ (部分 Fisher-Yates)。
 * 候補が足りなければ全件を返す。
 */
export const pickRandom = (
  candidates: readonly number[],
  count: number,
  random: () => number = Math.random,
): number[] => {
  const pool = [...candidates];
  const n = Math.max(0, Math.min(Math.floor(count), pool.length));
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, n);
};

export type CellTarget = "self" | "neighbors" | "random";

type TargetParams = {
  target: CellTarget;
  /** true: 塗られたタイルも上書きする / false: 未着色のみ */
  overwrite: boolean;
  /** メニューを開いたタイルの anchor */
  key: number;
  row: readonly number[];
  /** `key` のタイルの上下左右 (anchor) */
  neighbors: readonly number[];
  /** 盤にあるすべてのタイルの anchor (ランダムの母集団) */
  allKeys: readonly number[];
  /** これから塗る色 */
  color: number;
};

/** 実行対象になりうるタイル (ランダムの母集団を含む)。決定的 */
export const targetCandidates = ({
  target,
  overwrite,
  key,
  row,
  neighbors,
  allKeys,
  color,
}: TargetParams): number[] => {
  if (target === "random") {
    return allKeys.filter((k) => (overwrite ? (row[k] ?? 0) !== color : (row[k] ?? 0) === 0));
  }
  const base = target === "self" ? [key] : neighbors;
  return overwrite ? [...base] : filterUnpainted(row, base);
};

/** 実際に塗るタイル。ランダムのときだけ候補から `count` 個選ぶ */
export const computeTargets = (
  params: TargetParams & { count: number },
  random?: () => number,
): number[] => {
  const candidates = targetCandidates(params);
  return params.target === "random" ? pickRandom(candidates, params.count, random) : candidates;
};
