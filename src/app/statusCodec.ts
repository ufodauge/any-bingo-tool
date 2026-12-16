import { createDefaultGameStatus } from "@any-bingo/engine/status.ts";
import { createStatusCodec } from "@any-bingo/engine/statusCodec.ts";

import { builtinRegistry } from "#/app/registry.ts";

export const statusCodec = createStatusCodec(builtinRegistry);

export const defaultGameStatus = createDefaultGameStatus(builtinRegistry.defaultLayout.tag!);
