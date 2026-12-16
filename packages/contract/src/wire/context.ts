import { list, sizedBytes, struct } from "#/codec/codec.ts";
import { EXTERNAL_PLUGIN_STATE_MAX } from "#/limits.ts";
import { idCodec } from "#/wire/common.ts";
import { WIRE_LOCAL_BYTES_MAX, WIRE_PORTS_MAX, WIRE_QUERY_BYTES_MAX } from "#/wire/limits.ts";

export const wireContextCodec = struct({
  state: sizedBytes({ max: EXTERNAL_PLUGIN_STATE_MAX }),
  local: sizedBytes({ max: WIRE_LOCAL_BYTES_MAX }),
  ports: list(struct({ id: idCodec, query: sizedBytes({ max: WIRE_QUERY_BYTES_MAX }) }), {
    max: WIRE_PORTS_MAX,
  }),
});

export type WireContext = ReturnType<typeof wireContextCodec.decode>;
