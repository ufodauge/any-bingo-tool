import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { BoardsQuery } from "@any-bingo/contract/ports/board.ts";
import type { IconsQuery } from "@any-bingo/contract/ports/icons.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";

export type SectionTag = number;

export type EngineSnapshot = {
  readonly sections: Readonly<Record<SectionTag, unknown>>;
  readonly keptTags: readonly SectionTag[];
  readonly locals: ReadonlyMap<PluginId, unknown>;
  readonly boards: BoardsQuery;
  readonly teams: TeamsQuery;
  readonly icons: IconsQuery;
};
