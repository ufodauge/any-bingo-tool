import { enumOf, list, sizedBytes, struct, union, type Codec } from "#/codec/codec.ts";
import { EXTERNAL_PLUGIN_STATE_MAX } from "#/limits.ts";
import type { DenialStrength, Verdict } from "#/op.ts";
import { allValuesOf, boardIndexCodec, idCodec, tileKeyCodec } from "#/wire/common.ts";
import {
  WIRE_COMMAND_BYTES_MAX,
  WIRE_ENVELOPES_MAX,
  WIRE_LOCAL_BYTES_MAX,
  WIRE_MEMO_BYTES_MAX,
  WIRE_OPS_MAX,
} from "#/wire/limits.ts";

export const wireOpCodec = union({
  "set-state": { bytes: sizedBytes({ max: EXTERNAL_PLUGIN_STATE_MAX }) },
  "set-local": { bytes: sizedBytes({ max: WIRE_LOCAL_BYTES_MAX }) },
  command: { port: idCodec, command: sizedBytes({ max: WIRE_COMMAND_BYTES_MAX }) },
  "relocate-tile": { boardIndex: boardIndexCodec, from: tileKeyCodec, to: tileKeyCodec },
});

export type WireOp = ReturnType<typeof wireOpCodec.decode>;

export const wireOpsCodec = list(wireOpCodec, { max: WIRE_OPS_MAX });

export const wireGestureStepCodec = struct({
  ops: wireOpsCodec,
  memo: sizedBytes({ max: WIRE_MEMO_BYTES_MAX }),
});

const DENIAL_STRENGTHS = allValuesOf<DenialStrength>()(["block", "hint"]);

export const wireVerdictCodec: Codec<Verdict> = union({
  allow: {},
  deny: { strength: enumOf(DENIAL_STRENGTHS) },
});

export const wireEnvelopeCodec = struct({
  port: idCodec,
  command: sizedBytes({ max: WIRE_COMMAND_BYTES_MAX }),
  origin: idCodec,
});

export type WireEnvelope = ReturnType<typeof wireEnvelopeCodec.decode>;

export const wireEnvelopesCodec = list(wireEnvelopeCodec, { max: WIRE_ENVELOPES_MAX });
