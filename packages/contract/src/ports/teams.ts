import { list, struct, uint, type Infer } from "#/codec/codec.ts";
import { NO_PALETTE_NUMBER, type PaletteNumber } from "#/color.ts";
import { COLORS_MAX, TEAM_COUNT_MAX } from "#/limits.ts";
import { definePort } from "#/port.ts";

export type TeamNumber = number;

export const NO_TEAM: TeamNumber = 0;

const teamsQueryCodec = struct({
  teamCount: uint({ max: TEAM_COUNT_MAX }),
  colorOwners: list(uint({ max: TEAM_COUNT_MAX }), { max: COLORS_MAX }),
});

export type TeamsQuery = Infer<typeof teamsQueryCodec>;

export const teamsPort = definePort({ id: "teams", query: teamsQueryCodec });

export const colorCountOf = (teams: TeamsQuery): number => teams.colorOwners.length;

export const ownerOf = (teams: TeamsQuery, color: PaletteNumber): TeamNumber =>
  color === NO_PALETTE_NUMBER ? NO_TEAM : (teams.colorOwners[color - 1] ?? NO_TEAM);

export const colorsOf = (teams: TeamsQuery, team: TeamNumber): PaletteNumber[] =>
  teams.colorOwners.flatMap((owner, i) => (owner === team && team !== NO_TEAM ? [i + 1] : []));

export const representativeColorOf = (teams: TeamsQuery, team: TeamNumber): PaletteNumber =>
  colorsOf(teams, team)[0] ?? NO_PALETTE_NUMBER;

export const teamNumbersOf = (teams: TeamsQuery): TeamNumber[] =>
  Array.from({ length: teams.teamCount }, (_, i) => i + 1);
