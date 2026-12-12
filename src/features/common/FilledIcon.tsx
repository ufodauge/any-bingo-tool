import { Icon, type IconComponent } from "#/core/ui/Icon.tsx";

type Props = {
  Icon: IconComponent;
  size: 4 | 5;
};

export const FilledIcon = ({ Icon: Glyph, size }: Props) => (
  <Icon Icon={Glyph} size={size === 4 ? "sm" : "md"} />
);
