import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";

import styles from "#/core/ui/Button.module.css";

type ButtonVariant = "default" | "primary" | "quiet" | "danger" | "handle";

export type ButtonProps = Omit<ComponentProps<"button">, "aria-pressed"> & {
  variant?: ButtonVariant;
  pressed?: boolean;
};

export const Button = ({
  variant = "default",
  pressed,
  type = "button",
  className,
  ...rest
}: ButtonProps) => (
  <button
    type={type}
    data-variant={variant}
    aria-pressed={pressed}
    className={cx(styles.button, className)}
    {...rest}
  />
);
