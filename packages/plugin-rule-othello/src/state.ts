import { struct, type Infer } from "@any-bingo/contract/codec/codec.ts";
import type { SharedStateDecl } from "@any-bingo/contract/state.ts";
import { emptyTurnState, turnStateCodec } from "@any-bingo/rule-kit/turn/state.ts";

const othelloStateCodec = struct({ turn: turnStateCodec });

export type OthelloState = Infer<typeof othelloStateCodec>;

const emptyOthelloState = (): OthelloState => ({
  turn: emptyTurnState(),
});

export const othelloState: SharedStateDecl<OthelloState> = {
  codec: othelloStateCodec,
  lifetime: "round",
  empty: emptyOthelloState,
  reset: (state) => ({ ...state, turn: emptyTurnState() }),
};
