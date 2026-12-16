import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { AnyPort } from "@any-bingo/contract/port.ts";
import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";

import { definitionOf } from "#/definition.ts";
import { WasmPluginError, messageOf } from "#/errors.ts";
import { createHealthCell, registerHealth } from "#/health.ts";
import { checkManifest } from "#/manifest.ts";
import { openWasmModule } from "#/module.ts";
import { DEFAULT_KNOWN_PORTS, portsById } from "#/ports.ts";

export { WasmPluginError, type WasmPluginErrorCode } from "#/errors.ts";

export type WasmLoadOptions = {
  readonly usedTags: ReadonlySet<number>;
  readonly ports?: readonly AnyPort[];
};

const wasmPluginErrorOf = (error: unknown): WasmPluginError =>
  error instanceof WasmPluginError ? error : new WasmPluginError("call", messageOf(error));

export const loadWasmPlugin = async (
  bytes: Uint8Array,
  options: WasmLoadOptions,
): Promise<Result<AnyPluginDefinition, WasmPluginError>> => {
  const knownPorts = [...DEFAULT_KNOWN_PORTS, ...(options.ports ?? [])];
  try {
    const module = await openWasmModule(bytes);
    checkManifest(module.manifest, {
      usedTags: options.usedTags,
      knownPorts: portsById(knownPorts),
    });
    const health = createHealthCell();
    const definition = definitionOf({ module, health, knownPorts });
    registerHealth(definition, health);
    return ok(definition);
  } catch (error) {
    return err(wasmPluginErrorOf(error));
  }
};
