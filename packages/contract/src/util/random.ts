const UINT32_RANGE = 0x100000000;

export class SplitMix64 {
  #state: bigint;

  public constructor(seed: number) {
    this.#state = BigInt(Math.trunc(seed));
  }

  public next(): number {
    this.#state += 0x9e3779b97f4a7c15n;
    let z = this.#state;
    z = (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n;
    z = (z ^ (z >> 27n)) * 0x94d049bb133111ebn;
    z = z ^ (z >> 31n);
    return Number(z & 0xffffffffn) / UINT32_RANGE;
  }

  public nextInt(min: number, max: number) {
    return Math.floor(this.next() * (max - min) + min);
  }
}

export const shuffleArrayWith = <T>(array: readonly T[], rand: SplitMix64) => {
  const result = [...array];
  for (let i = array.length - 1; i > 0; i--) {
    const j = rand.nextInt(0, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
};

export const shuffleArray = <T>(array: readonly T[], seed: number) => {
  const rand = new SplitMix64(seed);
  return shuffleArrayWith(array, rand);
};

export type Weighted<T> = { value: T; weight: number };

const efraimidisSpirakisKey = (weight: number, rand: SplitMix64) =>
  Math.pow(rand.next(), 1 / weight);

export const weightedSampleWithoutReplacementWith = <T>(
  items: readonly Weighted<T>[],
  count: number,
  rand: SplitMix64,
): T[] => {
  const keyed = items
    .filter((item) => item.weight > 0)
    .map((item) => ({
      value: item.value,
      key: efraimidisSpirakisKey(item.weight, rand),
    }));
  keyed.sort((a, b) => b.key - a.key);

  return keyed.slice(0, count).map((item) => item.value);
};

const pickByCumulativeWeight = <T>(items: readonly Weighted<T>[], cursor: number): T => {
  let remaining = cursor;
  for (const item of items) {
    remaining -= item.weight;
    if (remaining <= 0) {
      return item.value;
    }
  }
  return items[items.length - 1].value;
};

export const weightedSampleWithReplacementWith = <T>(
  items: readonly Weighted<T>[],
  count: number,
  rand: SplitMix64,
): T[] => {
  const positive = items.filter((item) => item.weight > 0);
  const totalWeight = positive.reduce((sum, item) => sum + item.weight, 0);
  if (positive.length === 0 || totalWeight <= 0) {
    return [];
  }

  return Array.from({ length: count }, () =>
    pickByCumulativeWeight(positive, rand.next() * totalWeight),
  );
};

export const randomHexColor = (): string =>
  `#${Math.floor(Math.random() * 0x1000000)
    .toString(16)
    .padStart(6, "0")}`;

export const randomSeedNumber = (): number => Math.trunc(Math.random() * 1000000);
