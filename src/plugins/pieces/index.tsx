import { definePlugin } from "../../core/plugin/definePlugin";
import { User } from "lucide-react";
import { decoratePieces, pieceIndexOf } from "./decorate";
import { piecesDef } from "./def";
import { PiecePlaceOptions } from "./PlaceOptions";
import { placeSelectedPiece } from "./place";
import { PiecesMenuSection } from "./PiecesMenuSection";
import { removePiece } from "./rows";

export const piecesPlugin = definePlugin({
  ...piecesDef,
  decorateTile: decoratePieces,
  tools: [
    {
      id: "pieces.place",
      label: "キャラ",
      Icon: User,
      Options: PiecePlaceOptions,
      // down の直後に click も来るので、置くのは down だけ (ドラッグでなぞったマスには置かない)
      onTile: ({ kind, store, boardIndex, tile }) => {
        if (kind === "down") placeSelectedPiece(store, piecesPlugin, boardIndex, tile.key);
      },
      // このツールの間だけ、置いてあるキャラを押して取り除ける
      onBadge: ({ store, boardIndex, badgeId }) => {
        const index = pieceIndexOf(badgeId);
        if (index === undefined) return;
        store.set(
          piecesPlugin.stateAtom,
          removePiece(store.get(piecesPlugin.stateAtom), boardIndex, index),
        );
      },
    },
  ],
  CellMenuSection: (props) => <PiecesMenuSection plugin={piecesPlugin} {...props} />,
});
