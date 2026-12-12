import { useAtom, useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { Minus, Plus, Users } from "lucide-react";
import { useMemo, useCallback } from "react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { shuffleArray } from "#/core/util/random.ts";
import { useMarkerColorsValue } from "#/features/store/colors/colors.ts";
import { teamMembersAtom, teamsCountAtom } from "#/features/store/teamMembers.ts";
import { OpenEditMembersButton } from "#/features/teams/OpenEditMembersButton.tsx";
import { ShuffleButton } from "#/features/teams/ShuffleButton.tsx";
import { TeamColumn } from "#/features/teams/TeamColumn.tsx";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/TeamMembersContainer.module.css";

const RANDOM_SEED_MULTIPLIER = 1000000;
const MIN_TEAMS_COUNT = 2;
const MAX_TEAMS_COUNT = 4;

const incremented = (count: number) => (count >= MAX_TEAMS_COUNT ? count : count + 1);
const decremented = (count: number) => (count <= MIN_TEAMS_COUNT ? count : count - 1);

export const TeamMembersContainer = () => {
  const [allMembers, setAllMembers] = useAtom(teamMembersAtom);
  const teamsCount = useAtomValue(teamsCountAtom);
  const colors = useMarkerColorsValue();

  const teams = useMemo(() => {
    const enabledMembers = allMembers
      .map((member, originalIndex) => ({ ...member, originalIndex }))
      .filter((member) => member.enabled);
    return [...Map.groupBy(enabledMembers, (member) => member.index)].sort(
      ([teamIdA], [teamIdB]) => teamIdA - teamIdB,
    );
  }, [allMembers]);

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
    (targetIndex: number, newName: string) => {
      setAllMembers((prev) =>
        prev.map((member, i) => (i === targetIndex ? { ...member, name: newName } : member)),
      );
    },
    [setAllMembers],
  );

  const onShuffleButtonClicked = useAtomCallback(
    useCallback((get) => shuffleTeamMembers(get(teamsCountAtom)), [shuffleTeamMembers]),
  );

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <IconButton
          Icon={Minus}
          label={teamsMessages.fewer}
          disabled={teamsCount <= MIN_TEAMS_COUNT}
          onClick={() => changeTeamsCount("-")}
        />
        <Tooltip label={teamsMessages.teamCount}>
          <span className={styles.count}>
            <Users />
            {teamsCount}
          </span>
        </Tooltip>
        <IconButton
          Icon={Plus}
          label={teamsMessages.more}
          disabled={teamsCount >= MAX_TEAMS_COUNT}
          onClick={() => changeTeamsCount("+")}
        />
        <div className={styles.actions}>
          <ShuffleButton onClick={onShuffleButtonClicked} />
          <OpenEditMembersButton />
        </div>
      </div>

      <div className={styles.teams}>
        {teams.map(([teamId, members]) => (
          <TeamColumn
            key={`team-${teamId}`}
            teamNumber={teamId + 1}
            color={colors.at(teamId)}
            members={members}
            onMemberNameChange={handleNameChange}
          />
        ))}
      </div>
    </div>
  );
};
