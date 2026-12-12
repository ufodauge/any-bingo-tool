import { useId } from "react";

import type { IconComponent } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/core/ui/SegmentedControl.module.css";

type Option<T extends string | number> = {
  value: T;
  label?: string;
  Icon?: IconComponent;
};

type Props<T extends string | number> = {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

const Segment = <T extends string | number>({
  option,
  name,
  checked,
  onSelect,
}: {
  option: Option<T>;
  name: string;
  checked: boolean;
  onSelect: () => void;
}) => {
  const { Icon, label } = option;
  const segment = (
    <label className={styles.segment}>
      <input
        type="radio"
        name={name}
        className={styles.input}
        aria-label={label}
        checked={checked}
        onChange={onSelect}
      />
      <span className={styles.content}>{Icon ? <Icon /> : label}</span>
    </label>
  );
  return Icon && label ? <Tooltip label={label}>{segment}</Tooltip> : segment;
};

export const SegmentedControl = <T extends string | number>({
  label,
  options,
  value,
  onChange,
}: Props<T>) => {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={styles.group}>
      {options.map((option) => (
        <Segment
          key={option.value}
          option={option}
          name={name}
          checked={option.value === value}
          onSelect={() => onChange(option.value)}
        />
      ))}
    </div>
  );
};
