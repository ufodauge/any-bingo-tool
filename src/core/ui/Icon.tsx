import type { ComponentType } from "react";

import styles from "#/core/ui/Icon.module.css";
import { cx } from "#/core/ui/cx.ts";

export type IconComponent = ComponentType<{ className?: string }>;

type Props = {
  Icon: IconComponent;
  size?: "sm" | "md";
};

export const Icon = ({ Icon: Glyph, size = "md" }: Props) => (
  <Glyph className={cx(styles.icon, size === "sm" && styles.small)} />
);
