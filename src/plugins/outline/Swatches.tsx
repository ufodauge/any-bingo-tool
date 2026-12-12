import { Ban } from "lucide-react";
import type { ReactNode } from "react";

import { SwatchPicker } from "#/core/ui/SwatchPicker.tsx";

type Props = {
  value: number;
  palette: readonly string[];
  onChange: (value: number) => void;
};

const NONE = { label: "なし", Icon: Ban };

export const OutlineSwatches = ({ value, palette, onChange }: Props): ReactNode => (
  <SwatchPicker value={value} colors={palette} shape="ring" none={NONE} onChange={onChange} />
);
