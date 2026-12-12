import type { ComponentProps } from "react";

import styles from "#/core/ui/Checkbox.module.css";
import { cx } from "#/core/ui/cx.ts";

type Props = Omit<ComponentProps<"input">, "type">;

export const Checkbox = ({ className, ...rest }: Props) => (
  <input type="checkbox" className={cx(styles.checkbox, className)} {...rest} />
);
