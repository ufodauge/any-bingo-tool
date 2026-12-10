import type { ComponentType } from "react";

const SIZE_CLASS = {
  4: "size-4 fill-current",
  5: "size-5 fill-current",
} as const;

type Props = {
  Icon: ComponentType<{ className?: string }>;
  size: keyof typeof SIZE_CLASS;
};

export const FilledIcon = ({ Icon, size }: Props) => (
  <span className={SIZE_CLASS[size]}>
    <Icon className="size-full" />
  </span>
);
