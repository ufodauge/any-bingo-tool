import { GripVertical } from "lucide-react";
import type { ComponentProps } from "react";

import { cx } from "#/core/ui/cx.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";

import styles from "#/core/ui/DragHandle.module.css";

type Props = Omit<ComponentProps<typeof IconButton>, "Icon">;

export const DragHandle = ({ className, ...rest }: Props) => (
  <IconButton Icon={GripVertical} className={cx(styles.dragHandle, className)} {...rest} />
);
