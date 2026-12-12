import { Trash2 } from "lucide-react";

import { Checkbox } from "#/core/ui/Checkbox.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import type { Member } from "#/features/store/teamMembers.ts";

import styles from "#/features/teams/MemberEditorRow.module.css";

type Props = {
  member: Member;
  setMember: <Key extends keyof Member>(field: Key, value: Member[Key]) => void;
  removeMember: (id: string) => void;
};

export const MemberEditorRow = ({ member, setMember, removeMember }: Props) => (
  <div className={styles.row}>
    <Checkbox
      aria-label="参加"
      checked={member.enabled}
      onChange={(e) => setMember("enabled", e.currentTarget.checked)}
    />
    <TextInput
      aria-label="メンバー名"
      value={member.name}
      onChange={(e) => setMember("name", e.currentTarget.value)}
    />
    <IconButton Icon={Trash2} label="メンバーを削除" onClick={() => removeMember(member.id)} />
  </div>
);
