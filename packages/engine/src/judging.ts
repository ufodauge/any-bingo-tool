import type { DenialStrength, Op } from "@any-bingo/contract/op.ts";
import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { CommandEnvelope } from "@any-bingo/contract/port.ts";

import { contextOfPlugin, type EngineScope } from "#/scope.ts";

export type Denial = {
  readonly plugin: PluginId;
  readonly command: CommandEnvelope;
  readonly strength: DenialStrength;
};

export const envelopesOf = (origin: PluginId, ops: readonly Op[]): CommandEnvelope[] =>
  ops.flatMap((op) =>
    op.kind === "command" ? [{ port: op.port, command: op.command, origin }] : [],
  );

export const denialsOf = (
  scope: EngineScope,
  commands: readonly CommandEnvelope[],
): readonly Denial[] =>
  commands.flatMap((command) =>
    scope.resolution.active.plugins.flatMap((plugin): Denial[] => {
      if (plugin.judge === undefined) return [];
      const verdict = plugin.judge(contextOfPlugin(scope, plugin), command);
      return verdict.kind === "deny"
        ? [{ plugin: plugin.id, command, strength: verdict.strength }]
        : [];
    }),
  );

export const blockingDenialOf = (denials: readonly Denial[]): Denial | undefined =>
  denials.find(({ strength }) => strength === "block");

export const hintsOf = (denials: readonly Denial[]): readonly Denial[] =>
  denials.filter(({ strength }) => strength === "hint");
