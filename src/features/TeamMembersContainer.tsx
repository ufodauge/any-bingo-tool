import { paletteColor } from "@any-bingo/contract/color.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { representativeColorOf } from "@any-bingo/contract/ports/teams.ts";
import { shuffleArray } from "@any-bingo/contract/util/random.ts";
import { move } from "@dnd-kit/helpers";
import { DragDropProvider, type DragDropEventHandlers } from "@dnd-kit/react";
import { useAtom, useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { Columns3, Minus, Plus } from "lucide-react";
import { startTransition, useMemo, useCallback, useState, ViewTransition } from "react";

import { teamsQueryAtom } from "#/app/scope.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { cssColorOf } from "#/core/view/color.ts";
import { teamMembersAtom, teamsCountAtom } from "#/features/store/teamMembers.ts";
import { teamPanelOpenAtom } from "#/features/store/teamPanel.ts";
import { OpenEditMembersButton } from "#/features/teams/OpenEditMembersButton.tsx";
import { ShuffleButton } from "#/features/teams/ShuffleButton.tsx";
import { TeamColumn } from "#/features/teams/TeamColumn.tsx";
import {
  membersArrangedByTeams,
  teamGroupsOf,
  teamIdOfGroupKey,
  type TeamGroups,
} from "#/features/teams/teamGroups.ts";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/TeamMembersContainer.module.css";

const teamColorOf = (teams: TeamsQuery, teamIndex: number): string | undefined => {
  const number = representativeColorOf(teams, teamIndex + 1);
  return number === 0 ? undefined : cssColorOf(paletteColor(number));
};

const RANDOM_SEED_MULTIPLIER = 1000000;
const MIN_TEAMS_COUNT = 2;
const MAX_TEAMS_COUNT = 4;

const incremented = (count: number) => (count >= MAX_TEAMS_COUNT ? count : count + 1);
const decremented = (count: number) => (count <= MIN_TEAMS_COUNT ? count : count - 1);

export const TeamMembersContainer = () => {
  const [allMembers, setAllMembers] = useAtom(teamMembersAtom);
  const teamsCount = useAtomValue(teamsCountAtom);
  const teams = useAtomValue(teamsQueryAtom);
  const panelOpen = useAtomValue(teamPanelOpenAtom);

  const [dragGroups, setDragGroups] = useState<TeamGroups | null>(null);

  const restingGroups = useMemo(
    () => teamGroupsOf(allMembers, teamsCount),
    [allMembers, teamsCount],
  );
  const groups = dragGroups ?? restingGroups;
  const membersById = useMemo(
    () => new Map(allMembers.map((member) => [member.id, member])),
    [allMembers],
  );

  const handleDragStart = useCallback(() => setDragGroups(restingGroups), [restingGroups]);
  const handleDragOver: DragDropEventHandlers["onDragOver"] = useCallback(
    (event) => setDragGroups((current) => current && move(current, event)),
    [],
  );
  const handleDragEnd: DragDropEventHandlers["onDragEnd"] = useCallback(
    (event) => {
      if (!event.canceled && dragGroups) {
        const arranged = membersArrangedByTeams(allMembers, dragGroups);
        setAllMembers(arranged);
      }
      setDragGroups(null);
    },
    [allMembers, dragGroups, setAllMembers],
  );

  const shuffleTeamMembers = useAtomCallback(
    useCallback((_, set, teamsCount: number) => {
      set(teamMembersAtom, (prev) => {
        const grouped = Object.groupBy(prev, (v) => (v.enabled ? "enabled" : "disabled"));

        const enables = grouped.enabled ?? [];
        const disables = grouped.disabled ?? [];

        const balancedIndices = Array.from({ length: enables.length }, (_, i) => i % teamsCount);
        const shuffled = shuffleArray(balancedIndices, Math.random() * RANDOM_SEED_MULTIPLIER);
        return [
          ...shuffled.map((newTeamIndex, i) => ({
            ...enables[i],
            index: newTeamIndex,
          })),
          ...disables,
        ];
      });
    }, []),
  );

  const changeTeamsCount = useAtomCallback(
    useCallback(
      (get, set, act: "+" | "-") => {
        const currentTeamsCount = get(teamsCountAtom);
        const newTeamsCount =
          act === "+" ? incremented(currentTeamsCount) : decremented(currentTeamsCount);

        if (newTeamsCount === currentTeamsCount) {
          return;
        }

        set(teamsCountAtom, newTeamsCount);
        shuffleTeamMembers(newTeamsCount);
      },
      [shuffleTeamMembers],
    ),
  );

  const handleNameChange = useCallback(
    (id: string, newName: string) => {
      setAllMembers((prev) =>
        prev.map((member) => (member.id === id ? { ...member, name: newName } : member)),
      );
    },
    [setAllMembers],
  );

  const onShuffleButtonClicked = useAtomCallback(
    useCallback(
      (get) => startTransition(() => shuffleTeamMembers(get(teamsCountAtom))),
      [shuffleTeamMembers],
    ),
  );

  return (
    <div className={styles.panel}>
      <div className={styles.content} inert={!panelOpen}>
        <div className={styles.toolbar}>
          <IconButton
            Icon={Minus}
            label={teamsMessages.fewer}
            tooltip={false}
            disabled={teamsCount <= MIN_TEAMS_COUNT}
            onClick={() => startTransition(() => changeTeamsCount("-"))}
          />
          <Tooltip label={teamsMessages.teamCount}>
            <span className={styles.count}>
              <Columns3 />
              {teamsCount}
            </span>
          </Tooltip>
          <IconButton
            Icon={Plus}
            label={teamsMessages.more}
            tooltip={false}
            disabled={teamsCount >= MAX_TEAMS_COUNT}
            onClick={() => startTransition(() => changeTeamsCount("+"))}
          />
          <div className={styles.actions}>
            <ShuffleButton onClick={onShuffleButtonClicked} />
            <OpenEditMembersButton />
          </div>
        </div>

        <DragDropProvider
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className={styles.teams}>
            {Object.entries(groups).map(([key, ids]) => {
              const teamId = teamIdOfGroupKey(key);
              return (
                <ViewTransition key={`team-${key}`} name={`team-${key}`} enter="pop" exit="pop">
                  <TeamColumn
                    teamId={teamId}
                    color={teamColorOf(teams, teamId)}
                    members={ids.flatMap((id) => membersById.get(id) ?? [])}
                    onMemberNameChange={handleNameChange}
                  />
                </ViewTransition>
              );
            })}
          </div>
        </DragDropProvider>
      </div>
    </div>
  );
};
