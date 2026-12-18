import type { ButtonProps } from "#/core/ui/Button.tsx";
import type { IconComponent } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";

type Props = Omit<ButtonProps, "children" | "aria-label" | "pressed" | "onClick"> & {
  Icon: IconComponent;
  label: string;
  shortcut?: string;
  hint?: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
};

export const IconToggle = ({ pressed, onPressedChange, ...rest }: Props) => (
  <IconButton pressed={pressed} onClick={() => onPressedChange(!pressed)} {...rest} />
);
