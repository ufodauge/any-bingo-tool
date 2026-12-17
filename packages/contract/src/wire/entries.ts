import type { EdgeDecoration, TileDecoration, TileRef } from "#/appearance.ts";
import { optional, sizedBytes, struct, uint, type Codec } from "#/codec/codec.ts";
import type { DocBlock } from "#/doc.ts";
import { TEAM_COUNT_MAX } from "#/limits.ts";
import type { Verdict } from "#/op.ts";
import type { Target } from "#/target.ts";
import type { InputValue, MenuSection, Prompt, ViewNode } from "#/view.ts";
import { wireEdgeDecorationCodec, wireTileDecorationCodec } from "#/wire/appearance.ts";
import { boardIndexCodec, edgeIdCodec, targetCodec, tileRefCodec } from "#/wire/common.ts";
import { wireDocBlocksCodec } from "#/wire/doc.ts";
import { WIRE_INTENT_BYTES_MAX, WIRE_MEMO_BYTES_MAX } from "#/wire/limits.ts";
import {
  wireEnvelopeCodec,
  wireEnvelopesCodec,
  wireGestureStepCodec,
  wireOpsCodec,
  wireVerdictCodec,
  type WireEnvelope,
  type WireOp,
} from "#/wire/op.ts";
import {
  wireInputValueCodec,
  wireMenuSectionCodec,
  wirePromptCodec,
  wireViewNodesCodec,
} from "#/wire/view.ts";

export const wireIntentCodec: Codec<Uint8Array> = sizedBytes({ max: WIRE_INTENT_BYTES_MAX });

export type WireEntry<Req, Res> = {
  readonly number: number;
  readonly request: Codec<Req>;
  readonly response: Codec<Res>;
};

const entry = <Req, Res>(
  number: number,
  request: Codec<Req>,
  response: Codec<Res>,
): WireEntry<Req, Res> => ({ number, request, response });

const toolIndexCodec = uint({ max: 15 });
const noRequest = struct({});
const memoCodec = sizedBytes({ max: WIRE_MEMO_BYTES_MAX });

type Gesture = { readonly tool: number; readonly target: Target };
type GestureWithMemo = Gesture & { readonly memo: Uint8Array };
type GestureStep = { readonly ops: WireOp[]; readonly memo: Uint8Array };

const gestureCodec: Codec<Gesture> = struct({ tool: toolIndexCodec, target: targetCodec });
const gestureWithMemoCodec: Codec<GestureWithMemo> = struct({
  tool: toolIndexCodec,
  target: targetCodec,
  memo: memoCodec,
});

export const WIRE_ENTRIES = {
  decorateTile: entry<TileRef, TileDecoration>(1, tileRefCodec, wireTileDecorationCodec),
  decorateEdge: entry<{ boardIndex: number; edge: number }, EdgeDecoration>(
    2,
    struct({ boardIndex: boardIndexCodec, edge: edgeIdCodec }),
    wireEdgeDecorationCodec,
  ),
  toolClick: entry<Gesture, WireOp[]>(3, gestureCodec, wireOpsCodec),
  toolPress: entry<Gesture, GestureStep>(4, gestureCodec, wireGestureStepCodec),
  toolEnter: entry<GestureWithMemo, GestureStep>(5, gestureWithMemoCodec, wireGestureStepCodec),
  toolRelease: entry<GestureWithMemo, WireOp[]>(6, gestureWithMemoCodec, wireOpsCodec),
  toolOptions: entry<{ tool: number }, ViewNode<Uint8Array>[]>(
    7,
    struct({ tool: toolIndexCodec }),
    wireViewNodesCodec(wireIntentCodec),
  ),
  viewBoardHeader: entry<{ boardIndex: number }, ViewNode<Uint8Array>[]>(
    8,
    struct({ boardIndex: boardIndexCodec }),
    wireViewNodesCodec(wireIntentCodec),
  ),
  viewTeamColumn: entry<{ teamIndex: number }, ViewNode<Uint8Array>[]>(
    9,
    struct({ teamIndex: uint({ max: TEAM_COUNT_MAX - 1 }) }),
    wireViewNodesCodec(wireIntentCodec),
  ),
  viewCellMenu: entry<TileRef, MenuSection<Uint8Array> | undefined>(
    10,
    tileRefCodec,
    optional(wireMenuSectionCodec(wireIntentCodec)),
  ),
  viewSettings: entry<Record<string, never>, ViewNode<Uint8Array>[]>(
    11,
    noRequest,
    wireViewNodesCodec(wireIntentCodec),
  ),
  viewPrompt: entry<Record<string, never>, Prompt<Uint8Array> | undefined>(
    12,
    noRequest,
    optional(wirePromptCodec(wireIntentCodec)),
  ),
  handleIntent: entry<{ intent: Uint8Array; input: InputValue }, WireOp[]>(
    13,
    struct({ intent: wireIntentCodec, input: wireInputValueCodec }),
    wireOpsCodec,
  ),
  judge: entry<WireEnvelope, Verdict>(14, wireEnvelopeCodec, wireVerdictCodec),
  react: entry<WireEnvelope[], WireOp[]>(15, wireEnvelopesCodec, wireOpsCodec),
  viewGuide: entry<Record<string, never>, ViewNode<Uint8Array>[]>(
    16,
    noRequest,
    wireViewNodesCodec(wireIntentCodec),
  ),
  viewHandout: entry<Record<string, never>, DocBlock[]>(17, noRequest, wireDocBlocksCodec),
} as const;

export const WIRE_ENTRY_NUMBERS: readonly number[] = Object.values(WIRE_ENTRIES).map(
  ({ number }) => number,
);
