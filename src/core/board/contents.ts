// 中身の割り当て (パイプラインの②)。重み付き抽選でタイルにアイコンを割り当てる
//
// 乱数の消費順が変わると同じシードで別の盤面になり、共有済みの URL が壊れる。
// 中身の抽選は配置 (レイアウト) とは別の SplitMix64(seed) を使うので、順序を入れ替えない
import {
  shuffleArrayWith,
  SplitMix64,
  weightedSampleWithoutReplacementWith,
  weightedSampleWithReplacementWith,
  type Weighted,
} from "../../libs/random";

/** features/store/icons の IconConfig のうち、抽選に使う部分 */
export type IconWeight = {
  readonly pathImage: string;
  readonly enabled: boolean;
  readonly required: boolean;
  readonly weight: number;
};

export type DrawContentsInput = {
  iconConfigs: readonly IconWeight[];
  boardCount: number;
  seed: number;
  /** 共通シードのときは undefined。1 本の乱数列を全ボードで順に使う (既存の盤面を変えないため) */
  boardSeeds: readonly number[] | undefined;
  /** ボードごとの抽選数 (LayoutResult.contentSlots)。grid / random 系は size²、外形 mask は存在するマスの数 */
  contentSlots: readonly number[];
  allowSameElementOccurrence: boolean;
};

const toWeighted = (configs: readonly IconWeight[]): Weighted<string>[] =>
  configs.map((config) => ({ value: config.pathImage, weight: config.weight }));

/**
 * ボードごとの中身 (pathImage) を contentSlots[i] 個ずつ抽選する。
 * random 系でも size² 個を抽選し、先頭から配置数ぶんだけを使う (既存の盤面を変えないため)
 */
export const drawContents = ({
  iconConfigs,
  boardCount,
  seed,
  boardSeeds,
  contentSlots,
  allowSameElementOccurrence,
}: DrawContentsInput): string[][] => {
  const sharedRng = new SplitMix64(seed);
  const enabledConfigs = iconConfigs.filter((config) => config.enabled);
  const requiredConfigs = enabledConfigs.filter((config) => config.required);
  const optionalConfigs = enabledConfigs.filter((config) => !config.required);

  return Array.from({ length: boardCount }, (_, boardIndex) => {
    const cellsCount = contentSlots[boardIndex] ?? 0;
    const rng = boardSeeds === undefined ? sharedRng : new SplitMix64(boardSeeds[boardIndex]);
    const requiredPicks = allowSameElementOccurrence
      ? requiredConfigs.map((config) => config.pathImage).slice(0, cellsCount)
      : weightedSampleWithoutReplacementWith(
          toWeighted(requiredConfigs),
          Math.min(requiredConfigs.length, cellsCount),
          rng,
        );

    const remainingCount = Math.max(cellsCount - requiredPicks.length, 0);

    const optionalPicks = allowSameElementOccurrence
      ? weightedSampleWithReplacementWith(toWeighted(optionalConfigs), remainingCount, rng)
      : weightedSampleWithoutReplacementWith(toWeighted(optionalConfigs), remainingCount, rng);

    // 有効な要素だけでは埋めきれない場合は重複を許可して穴埋めする
    const shortfall = remainingCount - optionalPicks.length;
    const fillerPicks =
      shortfall > 0
        ? weightedSampleWithReplacementWith(toWeighted(enabledConfigs), shortfall, rng)
        : [];

    return shuffleArrayWith([...requiredPicks, ...optionalPicks, ...fillerPicks], rng);
  });
};
