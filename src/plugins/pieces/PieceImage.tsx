import type { CSSProperties, ReactNode } from "react";

import { cx } from "#/core/ui/cx.ts";

import styles from "#/plugins/pieces/PieceImage.module.css";

type Props = {
  url?: string;
  ringColor?: string;
  className?: string;
};

export const PieceImage = ({ url, ringColor, className }: Props): ReactNode => (
  <span
    className={cx(styles.piece, className)}
    style={ringColor ? ({ "--piece-ring": ringColor } as CSSProperties) : undefined}
  >
    {url === undefined ? "?" : <img draggable={false} src={url} alt="" />}
  </span>
);
