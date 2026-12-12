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
    data-ringed={ringColor !== undefined}
    style={ringColor ? ({ "--ring": ringColor } as CSSProperties) : undefined}
  >
    {url === undefined ? "?" : <img draggable={false} src={url} alt="" className={styles.image} />}
  </span>
);
