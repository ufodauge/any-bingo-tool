type Props = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export const ToggleSetting = ({ label, checked, onChange }: Props) => (
  <label className="label select-none">
    <input
      type="checkbox"
      className="toggle"
      checked={checked}
      onChange={(e) => onChange(e.currentTarget.checked)}
    />
    {label}
  </label>
);
