import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";

export type WasmPluginHealth =
  | { readonly kind: "running" }
  | { readonly kind: "halted"; readonly reason: string };

export type HealthCell = {
  current(): WasmPluginHealth;
  halt(reason: string): void;
  watch(listener: (health: WasmPluginHealth) => void): () => void;
};

const RUNNING: WasmPluginHealth = { kind: "running" };

export const createHealthCell = (): HealthCell => {
  let health: WasmPluginHealth = RUNNING;
  const listeners = new Set<(health: WasmPluginHealth) => void>();
  return {
    current: () => health,
    halt: (reason) => {
      if (health.kind === "halted") return;
      health = { kind: "halted", reason };
      for (const listener of listeners) listener(health);
    },
    watch: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

const cells = new WeakMap<AnyPluginDefinition, HealthCell>();

export const registerHealth = (definition: AnyPluginDefinition, cell: HealthCell): void => {
  cells.set(definition, cell);
};

export const wasmPluginHealthOf = (definition: AnyPluginDefinition): WasmPluginHealth =>
  cells.get(definition)?.current() ?? RUNNING;

export const watchWasmPluginHealth = (
  definition: AnyPluginDefinition,
  listener: (health: WasmPluginHealth) => void,
): (() => void) => cells.get(definition)?.watch(listener) ?? (() => undefined);
