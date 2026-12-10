import { definePlugin } from "../../core/plugin/definePlugin";
import { User, Users } from "lucide-react";
import { decoratePieces, pieceIndexOf } from "./decorate";
import { piecesDef } from "./def";
import { PiecePlaceOptions } from "./PlaceOptions";
import { placeSelectedPiece } from "./place";
import { PiecesMenuSection } from "./PiecesMenuSection";
import { removePiece } from "./rows";

export const piecesPlugin = definePlugin({
  ...piecesDef,
  Icon: Users,
  decorateTile: decoratePieces,
  tools: [
    {
      id: "pieces.place",
      label: "キャラ",
      Icon: User,
      Options: PiecePlaceOptions,
      onTile: ({ kind, store, boardIndex, tile }) => {
        if (kind === "down") placeSelectedPiece(store, piecesPlugin, boardIndex, tile.key);
      },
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
