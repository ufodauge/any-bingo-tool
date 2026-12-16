import { NO_TEAM, teamNumbersOf } from "@any-bingo/contract/ports/teams.ts";
import { useAtomValue } from "jotai";
import { UserRound, Users } from "lucide-react";
import type { ReactNode } from "react";

import { teamsQueryAtom } from "#/app/scope.ts";
import { Icon } from "#/core/ui/Icon.tsx";
import { Select } from "#/core/ui/Select.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { settingsMessages } from "#/messages/settings.ts";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/settings/MarkerOwnerSelect.module.css";

type Props = {
  owner: number;
  onChange: (owner: number) => void;
};

export const MarkerOwnerSelect = ({ owner, onChange }: Props): ReactNode => {
  const teams = useAtomValue(teamsQueryAtom);
  return (
    <span className={styles.owner}>
      <Tooltip label={settingsMessages.markers.owner}>
        <span aria-hidden="true">
          <Icon Icon={owner === NO_TEAM ? Users : UserRound} />
        </span>
      </Tooltip>
      <Select
        aria-label={settingsMessages.markers.owner}
        value={owner}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      >
        <option value={NO_TEAM}>{settingsMessages.markers.noOwner}</option>
        {teamNumbersOf(teams).map((team) => (
          <option key={team} value={team}>
            {teamsMessages.teamName(team)}
          </option>
        ))}
      </Select>
    </span>
  );
};
