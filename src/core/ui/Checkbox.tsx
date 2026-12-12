import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";

import styles from "#/core/ui/Checkbox.module.css";

type Props = Omit<ComponentProps<"input">, "type">;

export const Checkbox = ({ className, ...rest }: Props) => (
  <input type="checkbox" className={cx(styles.checkbox, className)} {...rest} />
);
