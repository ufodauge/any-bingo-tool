import type { ComponentProps } from "react";

import styles from "#/core/ui/Select.module.css";
import { cx } from "#/core/ui/cx.ts";

type Props = ComponentProps<"select">;

export const Select = ({ className, ...rest }: Props) => (
  <select className={cx(styles.select, className)} {...rest} />
);
