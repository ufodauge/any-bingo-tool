import { TextInput } from "#/core/ui/TextInput.tsx";

type TeamMemberInputProps = {
  value: string;
  onChange: (value: string) => void;
};

export const TeamMemberInput = ({ value, onChange }: TeamMemberInputProps) => (
  <TextInput
    placeholder="member?"
    aria-label="メンバー名"
    value={value}
    onChange={(e) => onChange(e.currentTarget.value)}
  />
);
