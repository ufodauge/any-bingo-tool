import { Button, type ButtonProps } from "#/core/ui/Button.tsx";
import { cx } from "#/core/ui/cx.ts";
import type { IconComponent } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/core/ui/IconButton.module.css";

type Props = Omit<ButtonProps, "children" | "aria-label"> & {
  Icon: IconComponent;
  label: string;
  shortcut?: string;
  hint?: string;
};

export const IconButton = ({
  Icon,
  label,
  shortcut,
  hint,
  variant = "quiet",
  className,
  ...rest
}: Props) => (
  <Tooltip label={[shortcut ? `${label} (${shortcut})` : label, hint].filter(Boolean).join(": ")}>
    <Button
      variant={variant}
      aria-label={label}
      className={cx(styles.iconButton, className)}
      {...rest}
    >
      <Icon />
    </Button>
  </Tooltip>
);
