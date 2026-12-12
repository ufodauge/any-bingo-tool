import { Eraser } from "lucide-react";
import type { ReactNode } from "react";

import { SwatchPicker } from "#/core/ui/SwatchPicker.tsx";
import { wallsMessages } from "#/messages/plugins/walls.ts";

type Props = {
  value: number;
  palette: readonly string[];
  onChange: (value: number) => void;
};

const NONE = { label: wallsMessages.eraser, Icon: Eraser };

export const WallSwatches = ({ value, palette, onChange }: Props): ReactNode => (
  <SwatchPicker value={value} colors={palette} shape="bar" none={NONE} onChange={onChange} />
);
