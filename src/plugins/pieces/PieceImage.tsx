import type { ReactNode } from "react";

type Props = {
  /** 無ければ「?」 (アイコンの番号がリソースの範囲外のとき) */
  url?: string;
  /** 0 のとき、または CSS 色が無いときはリング無し */
  ringColor?: string;
  className?: string;
};

/** 丸く切り抜いたキャラの画像 (ヘッダーの選択・⋯ メニューの一覧用)。盤の上のバッジは core の TileView が描く */
export const PieceImage = ({ url, ringColor, className = "size-8" }: Props): ReactNode => (
  <span
    className={`${className} bg-base-100 text-base-content/60 box-border grid shrink-0 place-items-center overflow-hidden rounded-full text-sm`}
    style={{ border: ringColor ? `3px solid ${ringColor}` : "1px solid var(--color-base-300)" }}
  >
    {url === undefined ? (
      "?"
    ) : (
      <img draggable={false} src={url} alt="" className="size-full object-cover" />
    )}
  </span>
);
