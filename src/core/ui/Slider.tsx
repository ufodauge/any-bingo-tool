import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";

import styles from "#/core/ui/Slider.module.css";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange"> & {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

export const Slider = ({ label, onChange, className, ...rest }: Props) => (
  <input
    type="range"
    aria-label={label}
    className={cx(styles.slider, className)}
    onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
    {...rest}
  />
);
