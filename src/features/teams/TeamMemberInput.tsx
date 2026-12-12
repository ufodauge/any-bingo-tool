import { TextInput } from "#/core/ui/TextInput.tsx";
import { teamsMessages } from "#/messages/teams.ts";

type TeamMemberInputProps = {
  value: string;
  onChange: (value: string) => void;
};

export const TeamMemberInput = ({ value, onChange }: TeamMemberInputProps) => (
  <TextInput
    placeholder={teamsMessages.memberPlaceholder}
    aria-label={teamsMessages.memberName}
    value={value}
    onChange={(e) => onChange(e.currentTarget.value)}
  />
);
