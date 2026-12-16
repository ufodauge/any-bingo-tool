import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { CommandEnvelope, PortId } from "@any-bingo/contract/port.ts";

export const REACTION_ROUND_LIMIT = 32;

export type ExecutionProblem =
  | { readonly kind: "denied"; readonly by: PluginId; readonly command: CommandEnvelope }
  | { readonly kind: "reaction-limit"; readonly limit: number }
  | { readonly kind: "unknown-origin"; readonly origin: PluginId }
  | { readonly kind: "no-state"; readonly pluginId: PluginId }
  | { readonly kind: "no-provider"; readonly port: PortId }
  | { readonly kind: "no-command"; readonly port: PortId };

export class ExecutionError extends Error {
  readonly problem: ExecutionProblem;
  constructor(problem: ExecutionProblem) {
    super(`Execution failed: ${problem.kind}`);
    this.problem = problem;
  }
}
