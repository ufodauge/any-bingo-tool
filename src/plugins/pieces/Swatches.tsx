import type { ReactNode } from "react";

import { Ban } from "lucide-react";

type Props = {
  /** 0 = 色なし、1.. = パレットの添字 + 1 */
  value: number;
  palette: readonly string[];
  onChange: (value: number) => void;
};

const base = "size-6 shrink-0 cursor-pointer rounded-full";
const selectedClass = (selected: boolean) => (selected ? "ring-primary ring-2 ring-offset-1" : "");

/** キャラの周りのリングの色の選択。リングの色なので、縁だけ色の付いた丸にする (縁どりと同じ) */
export const PieceSwatches = ({ value, palette, onChange }: Props): ReactNode => (
  <div className="flex flex-wrap items-center gap-1.5">
    <span className="tooltip" data-tip="色なし">
      <button
        type="button"
        aria-label="色なし"
        className={`${base} border-base-content/20 text-base-content/60 grid place-items-center border-2 ${selectedClass(value === 0)}`}
        onClick={() => onChange(0)}
      >
        <span className="size-4 fill-current">
          <Ban className="size-full" />
        </span>
      </button>
    </span>
    {palette.map((color, i) => (
      <button
        type="button"
        key={`color-${i}`}
        aria-label={`色 ${i + 1}`}
        className={`${base} border-4 ${selectedClass(value === i + 1)}`}
        style={{ borderColor: color }}
        onClick={() => onChange(i + 1)}
      />
    ))}
  </div>
);
