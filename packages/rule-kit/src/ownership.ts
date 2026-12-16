import { paletteColorOrNone, type ColorRef } from "@any-bingo/contract/color.ts";
import { valueAt, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import {
  NO_TEAM,
  ownerOf,
  representativeColorOf,
  type TeamNumber,
  type TeamsQuery,
} from "@any-bingo/contract/ports/teams.ts";
import type { TileKey } from "@any-bingo/contract/topology/topology.ts";

/**
 * @example teamOfBoard(0) // => 1
 */
export const teamOfBoard = (boardIndex: number): TeamNumber => boardIndex + 1;

/**
 * @example boardOfTeam(2) // => 1
 */
export const boardOfTeam = (team: TeamNumber): number => team - 1;

export const teamOfTile = (
  paint: KeyedRows,
  teams: TeamsQuery,
  boardIndex: number,
  key: TileKey,
): TeamNumber => ownerOf(teams, valueAt(paint, boardIndex, key));

export const isTileOwnedBy = (
  paint: KeyedRows,
  teams: TeamsQuery,
  boardIndex: number,
  team: TeamNumber,
): ((key: TileKey) => boolean) => {
  return (key) => team !== NO_TEAM && teamOfTile(paint, teams, boardIndex, key) === team;
};

export const isTilePainted = (paint: KeyedRows, boardIndex: number, key: TileKey): boolean =>
  valueAt(paint, boardIndex, key) !== 0;

export const teamColorRef = (teams: TeamsQuery, team: TeamNumber): ColorRef | undefined =>
  paletteColorOrNone(representativeColorOf(teams, team));
