import { Ban } from "lucide-react";
import type { ReactNode } from "react";

import { SwatchPicker } from "#/core/ui/SwatchPicker.tsx";
import { piecesMessages } from "#/messages/plugins/pieces.ts";

type Props = {
  value: number;
  palette: readonly string[];
  onChange: (value: number) => void;
};

const NONE = { label: piecesMessages.noColor, Icon: Ban };

export const PieceSwatches = ({ value, palette, onChange }: Props): ReactNode => (
  <SwatchPicker value={value} colors={palette} shape="ring" none={NONE} onChange={onChange} />
);
