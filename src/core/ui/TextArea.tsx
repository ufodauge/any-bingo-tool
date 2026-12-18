import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";

import styles from "#/core/ui/TextArea.module.css";

type Props = ComponentProps<"textarea">;

export const TextArea = ({ className, rows = 3, ...rest }: Props) => (
  <textarea rows={rows} className={cx(styles.area, className)} {...rest} />
);
