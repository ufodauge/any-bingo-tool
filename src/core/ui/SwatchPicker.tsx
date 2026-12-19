import type { IconComponent } from "#/core/ui/Icon.tsx";
import { Icon } from "#/core/ui/Icon.tsx";
import { Swatch, type SwatchShape } from "#/core/ui/Swatch.tsx";
import { commonMessages } from "#/messages/common.ts";

import styles from "#/core/ui/SwatchPicker.module.css";

type None = {
  label: string;
  Icon: IconComponent;
};

type Props = {
  value: number;
  colors: readonly string[];
  onChange: (value: number) => void;
  shape?: SwatchShape;
  none?: None;
  labelOf?: (value: number) => string;
  tooltip?: boolean;
};

const defaultLabelOf = commonMessages.colorNumber;

export const SwatchPicker = ({
  value,
  colors,
  onChange,
  shape = "dot",
  none,
  labelOf = defaultLabelOf,
  tooltip,
}: Props) => {
  const offset = none ? 1 : 0;
  return (
    <div className={styles.picker}>
      {none && (
        <Swatch
          label={none.label}
          tooltip={tooltip}
          selected={value === 0}
          onSelect={() => onChange(0)}
        >
          <Icon Icon={none.Icon} size="sm" />
        </Swatch>
      )}
      {colors.map((color, i) => (
        <Swatch
          key={`${color}-${i}`}
          color={color}
          label={labelOf(i + offset)}
          tooltip={tooltip}
          shape={shape}
          selected={value === i + offset}
          onSelect={() => onChange(i + offset)}
        />
      ))}
    </div>
  );
};
