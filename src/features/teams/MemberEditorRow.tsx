import { Trash2 } from "lucide-react";
import type { Member } from "#/features/store/teamMembers.ts";
import { FilledIcon } from "#/features/common/FilledIcon.tsx";

type Props = {
  member: Member;
  setMember: <Key extends keyof Member>(field: Key, value: Member[Key]) => void;
  removeMember: (id: string) => void;
};

export const MemberEditorRow = ({ member, setMember, removeMember }: Props) => {
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
      <input
        type="checkbox"
        className="checkbox"
        checked={member.enabled}
        onChange={(e) => setMember("enabled", e.currentTarget.checked)}
      />
      <input
        type="text"
        className="input bg-transparent"
        value={member.name}
        onChange={(e) => setMember("name", e.currentTarget.value)}
      />

      <button
        className="btn btn-error btn-ghost btn-sm btn-circle"
        type="button"
        onClick={() => removeMember(member.id)}
      >
        <FilledIcon size={4} Icon={Trash2} />
      </button>
    </div>
  );
};
