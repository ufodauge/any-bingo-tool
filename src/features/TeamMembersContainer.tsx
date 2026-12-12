import { useAtom, useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useMemo, useCallback } from "react";

import { Minus, Plus, Users } from "lucide-react";
import { shuffleArray } from "#/core/util/random.ts";
import { useMarkerColorsValue } from "#/features/store/colors/colors.ts";
import { teamMembersAtom, teamsCountAtom } from "#/features/store/teamMembers.ts";
import { OpenEditMembersButton } from "#/features/teams/OpenEditMembersButton.tsx";
import { ShuffleButton } from "#/features/teams/ShuffleButton.tsx";
import { TeamColumn } from "#/features/teams/TeamColumn.tsx";
import { FilledIcon } from "#/features/common/FilledIcon.tsx";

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
    <div className="@container flex flex-col gap-2 p-2">
      <div className="rounded-box bg-base-200 flex items-center gap-2 p-1">
        <div className="tooltip tooltip-bottom" data-tip="チーム数">
          <div className="flex items-center">
            <button
              className="btn btn-ghost btn-xs btn-square"
              aria-label="チームを減らす"
              disabled={teamsCount <= MIN_TEAMS_COUNT}
              onClick={() => changeTeamsCount("-")}
            >
              <FilledIcon size={4} Icon={Minus} />
            </button>
            <span className="flex items-center gap-1 px-1 text-sm font-bold">
              <span className="size-4 fill-current opacity-70">
                <Users className="size-full" />
              </span>
              {teamsCount}
            </span>
            <button
              className="btn btn-ghost btn-xs btn-square"
              aria-label="チームを増やす"
              disabled={teamsCount >= MAX_TEAMS_COUNT}
              onClick={() => changeTeamsCount("+")}
            >
              <FilledIcon size={4} Icon={Plus} />
            </button>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <ShuffleButton onClick={onShuffleButtonClicked} />
          <OpenEditMembersButton />
        </div>
      </div>

      <div
        className="grid items-start gap-2"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 9rem), 1fr))" }}
      >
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
