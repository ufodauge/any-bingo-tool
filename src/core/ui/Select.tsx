import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";

import styles from "#/core/ui/Select.module.css";

type Props = ComponentProps<"select">;

export const Select = ({ className, ...rest }: Props) => (
  <select className={cx(styles.select, className)} {...rest} />
);
