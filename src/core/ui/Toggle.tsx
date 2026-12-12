import styles from "#/core/ui/Toggle.module.css";

type Props = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

export const Toggle = ({ label, checked, onChange, disabled }: Props) => (
  <label className={styles.toggle}>
    <input
      type="checkbox"
      role="switch"
      className={styles.input}
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.currentTarget.checked)}
    />
    {label}
  </label>
);
