// レイアウトプラグインから盤ごとの Topology を作る
//
// 共有シードでは 1 本の乱数列を全ボードで順に使い、ボードごとのシードではボードごとに新しい乱数を使う。
// これは generateBoards の配置と同じ消費順で、変えると同じシードで別の盤面になる (ゴールデンで守っている)
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import { SplitMix64 } from "../../libs/random.ts";
import { buildTopology, type Topology } from "../topology/topology.ts";
import type { LayoutProvider, LayoutResult } from "./definePlugin.ts";

export type ComputeLayoutsInput<O> = {
  layout: LayoutProvider<O>;
  options: O;
  size: number;
  boardCount: number;
  seed: number;
  /** 共通シードのときは undefined (全ボードで 1 本の乱数列を順に使う) */
  boardSeeds: readonly number[] | undefined;
};

export const computeLayouts = <O>({
  layout,
  options,
  size,
  boardCount,
  seed,
  boardSeeds,
}: ComputeLayoutsInput<O>): LayoutResult[] => {
  const sharedRng = new SplitMix64(seed);
  return Array.from({ length: boardCount }, (_, boardIndex) =>
    layout.compute({
      options,
      size,
      boardIndex,
      rng: boardSeeds === undefined ? sharedRng : new SplitMix64(boardSeeds[boardIndex]!),
    }),
  );
};

export const topologyOf = ({ lattice, present, rects }: LayoutResult): Topology =>
  buildTopology(lattice, present, rects);
