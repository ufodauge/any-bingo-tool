import { representativeColorOf, type TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import { shuffleArrayWith } from "@any-bingo/contract/util/random.ts";
import { pickIconCells } from "@any-bingo/rule-kit/iconCells.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";

import {
  opponentBoardOf,
  withColors,
  withObstacles,
  type Position,
  type Rules,
} from "#/position.ts";
import { withSameIconStarted } from "#/sameIcon.ts";
import { RANDOM_TAKE_CELLS } from "#/shapes.ts";
import { keysOnBoard, scoreOf } from "#/state.ts";

const SAME_ICON_SALT = 0x51c0;

export const placeObstacles = (
  position: Position,
  boardIndex: number,
  centers: readonly number[],
): Position => {
  const invincible = new Set(keysOnBoard(position.state.invincible, boardIndex));
  const existing = keysOnBoard(position.state.obstacles, boardIndex);
  const placed = new Set(centers.filter((key) => !invincible.has(key) && !existing.includes(key)));
  const crushed = withColors(position, boardIndex, (colors) =>
    colors.map((color, key) => (placed.has(key) ? 0 : color)),
  );
  return withObstacles(crushed, boardIndex, [...existing, ...placed]);
};

export const takeRandomCells = (
  rules: Rules,
  position: Position,
  team: TeamNumber,
  randomTakes: number,
): Position => {
  const boardIndex = boardOfTeam(team);
  const color = representativeColorOf(rules.teams, team);
  const obstacles = new Set(keysOnBoard(position.state.obstacles, boardIndex));
  const empties = (position.colors[boardIndex] ?? []).flatMap((value, key) =>
    value === 0 && !obstacles.has(key) ? [key] : [],
  );
  if (randomTakes === 0 || color === 0) return position;
  const rng = rules.random(
    position.state.turn.completedRounds,
    team,
    scoreOf(position.state, team),
    empties.length,
  );
  const taken = new Set(shuffleArrayWith(empties, rng).slice(0, randomTakes * RANDOM_TAKE_CELLS));
  return withColors(position, boardIndex, (colors) =>
    colors.map((value, key) => (taken.has(key) ? color : value)),
  );
};

export const startSameIcon = (rules: Rules, position: Position, team: TeamNumber): Position => {
  if (rules.iconCount === 0) return position;
  const rng = rules.random(
    SAME_ICON_SALT,
    position.state.turn.completedRounds,
    team,
    scoreOf(position.state, team),
    rules.iconCount,
  );
  const picked = pickIconCells({
    iconCount: rules.iconCount,
    keys: Array.from({ length: rules.side * rules.side }, (_, key) => key),
    count: position.state.effectSetup.sameIconCells,
    random: rng,
  });
  return picked === undefined
    ? position
    : {
        ...position,
        state: withSameIconStarted(position.state, opponentBoardOf(rules.teams, team), picked),
      };
};
