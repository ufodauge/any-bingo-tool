import { NO_TEAM, type TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import type { TileKey, Topology } from "@any-bingo/contract/topology/topology.ts";

import {
  tileAtUnit,
  unitsOfTile,
  unitStep,
  UNIT_DIRECTIONS,
  type UnitPoint,
} from "#/board/unitGrid.ts";

export type FlankingInput = {
  readonly topology: Topology;
  readonly teamOfTile: (key: TileKey) => TeamNumber;
  readonly placed: readonly TileKey[];
  readonly mover: TeamNumber;
};

type Ray = { readonly crossed: readonly TileKey[]; readonly closed: boolean };

const isOpponent = (team: TeamNumber, mover: TeamNumber): boolean =>
  team !== NO_TEAM && team !== mover;

/**
 * @example flippedTileKeys({ topology, teamOfTile, placed: [12], mover: 1 }) // => keys of the opponent tiles lying between key 12 and another tile of team 1
 */
export const flippedTileKeys = ({
  topology,
  teamOfTile,
  placed,
  mover,
}: FlankingInput): TileKey[] => {
  const placedKeys = new Set(placed);
  const teamAt = (point: UnitPoint): { key?: TileKey; team: TeamNumber } => {
    const tile = tileAtUnit(topology, point);
    if (tile === undefined) return { team: NO_TEAM };
    return { key: tile.key, team: placedKeys.has(tile.key) ? mover : teamOfTile(tile.key) };
  };

  const castRay = (from: UnitPoint, direction: UnitPoint): Ray => {
    const crossed: TileKey[] = [];
    for (let distance = 1; ; distance++) {
      const { key, team } = teamAt(unitStep(from, direction, distance));
      if (key === undefined || team === NO_TEAM) return { crossed, closed: false };
      if (!isOpponent(team, mover)) return { crossed, closed: true };
      if (!crossed.includes(key)) crossed.push(key);
    }
  };

  const flipped = placed
    .flatMap((key) => topology.tileByKey(key) ?? [])
    .flatMap(unitsOfTile)
    .flatMap((unit) => UNIT_DIRECTIONS.map((direction) => castRay(unit, direction)))
    .filter((ray) => ray.closed)
    .flatMap((ray) => ray.crossed);
  return [...new Set(flipped)];
};
