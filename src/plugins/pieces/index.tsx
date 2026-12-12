import { User, Users } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { piecesMessages } from "#/messages/plugins/pieces.ts";
import { decoratePieces, pieceIndexOf } from "#/plugins/pieces/decorate.ts";
import { piecesDef } from "#/plugins/pieces/def.ts";
import { PiecesMenuSection } from "#/plugins/pieces/PiecesMenuSection.tsx";
import { placeSelectedPiece } from "#/plugins/pieces/place.ts";
import { PiecePlaceOptions } from "#/plugins/pieces/PlaceOptions.tsx";
import { removePiece } from "#/plugins/pieces/rows.ts";

export const piecesPlugin = definePlugin({
  ...piecesDef,
  Icon: Users,
  decorateTile: decoratePieces,
  tools: [
    {
      id: "pieces.place",
      label: piecesMessages.placeTool,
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
