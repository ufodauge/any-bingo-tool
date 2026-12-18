import { Checkbox } from "#/core/ui/Checkbox.tsx";
import type { IconComponent } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/core/ui/IconCheckbox.module.css";

type Props = {
  Icon: IconComponent;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export const IconCheckbox = ({ Icon, label, hint, checked, disabled, onCheckedChange }: Props) => (
  <Tooltip label={[label, hint].filter(Boolean).join(": ")}>
    <label
      className={styles.iconCheckbox}
      data-checked={checked || undefined}
      data-disabled={disabled || undefined}
    >
      <Checkbox
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onCheckedChange(e.currentTarget.checked)}
      />
      <Icon />
    </label>
  </Tooltip>
);
