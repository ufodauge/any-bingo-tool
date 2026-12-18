import { GripVertical } from "lucide-react";

import { Button, type ButtonProps } from "#/core/ui/Button.tsx";
import { cx } from "#/core/ui/cx.ts";

import styles from "#/core/ui/DragHandle.module.css";

type Props = Omit<ButtonProps, "children" | "aria-label" | "variant"> & { label: string };

export const DragHandle = ({ label, className, ...rest }: Props) => (
  <Button
    variant="handle"
    aria-label={label}
    className={cx(styles.dragHandle, className)}
    {...rest}
  >
    <GripVertical />
  </Button>
);
