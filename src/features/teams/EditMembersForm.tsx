import { useAtom } from "jotai";
import { Plus } from "lucide-react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { withViewTransition } from "#/features/common/withViewTransition.ts";
import { DEFAULT_NAMES, teamMembersAtom } from "#/features/store/teamMembers.ts";
import { MemberEditorRow } from "#/features/teams/MemberEditorRow.tsx";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/teams/EditMembersForm.module.css";

export const EditMembersForm = () => {
  const [allMembers, setAllMembers] = useAtom(teamMembersAtom);

  return (
    <div className={styles.form}>
      <div className={styles.rows}>
        {allMembers.map((field) => (
          <MemberEditorRow
            key={field.id}
            member={field}
            setMember={(key, value) =>
              setAllMembers((p) => p.map((v) => (v.id === field.id ? { ...v, [key]: value } : v)))
            }
            removeMember={(id) =>
              withViewTransition(() => setAllMembers((p) => p.filter((v) => v.id !== id)))
            }
          />
        ))}
      </div>
      <IconButton
        Icon={Plus}
        label={teamsMessages.addMember}
        onClick={() =>
          withViewTransition(() =>
            setAllMembers((prev) => [
              ...prev,
              {
                enabled: true,
                id: crypto.randomUUID(),
                index: 0,
                name:
                  DEFAULT_NAMES.at(Math.floor(Math.random() * DEFAULT_NAMES.length)) ?? "(name)",
              },
            ]),
          )
        }
      />
    </div>
  );
};
