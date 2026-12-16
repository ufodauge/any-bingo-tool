import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";

import type { PaletteEntry } from "#/status.ts";

export const teamsQueryOf = (teamCount: number, palette: readonly PaletteEntry[]): TeamsQuery => ({
  teamCount,
  colorOwners: palette.map(({ owner }) => owner),
});
