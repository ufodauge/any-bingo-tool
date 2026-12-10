import type { Topology } from "../topology/topology";

/** タイルの中身。topology.tiles と同じ並びで持つ */
export type TileContent = {
  readonly pathImage: string;
  /** アイコンリソースから引いた画像の URL (見つからなければ "") */
  readonly url: string;
};

/** パイプラインが 1 枚のボードについて作るもの (レイアウト ① と中身の割り当て ②) */
export type BoardData = {
  readonly topology: Topology;
  readonly contents: readonly TileContent[];
};
