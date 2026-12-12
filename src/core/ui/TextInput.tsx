import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";

import styles from "#/core/ui/TextInput.module.css";

type Props = ComponentProps<"input">;

export const TextInput = ({ className, type = "text", ...rest }: Props) => (
  <input type={type} className={cx(styles.input, className)} {...rest} />
);
