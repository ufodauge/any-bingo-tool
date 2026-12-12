import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";
import type { IconComponent } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import buttonStyles from "#/core/ui/Button.module.css";
import styles from "#/core/ui/IconButton.module.css";

type Props = Omit<ComponentProps<"a">, "children" | "aria-label" | "target" | "rel"> & {
  Icon: IconComponent;
  label: string;
  href: string;
};

export const IconLink = ({ Icon, label, className, ...rest }: Props) => (
  <Tooltip label={label}>
    <a
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      data-variant="quiet"
      className={cx(buttonStyles.button, styles.iconButton, className)}
      {...rest}
    >
      <Icon />
    </a>
  </Tooltip>
);
