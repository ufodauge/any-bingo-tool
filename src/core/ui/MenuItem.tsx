import type { ComponentProps } from "react";

import { Button } from "#/core/ui/Button.tsx";
import { cx } from "#/core/ui/cx.ts";
import type { IconComponent } from "#/core/ui/Icon.tsx";

import styles from "#/core/ui/MenuItem.module.css";

type Props = Omit<ComponentProps<typeof Button>, "variant" | "role"> & {
  Icon?: IconComponent;
};

export const MenuItem = ({ Icon, children, className, ...rest }: Props) => (
  <Button variant="quiet" role="menuitem" className={cx(styles.item, className)} {...rest}>
    {Icon && <Icon />}
    {children}
  </Button>
);
