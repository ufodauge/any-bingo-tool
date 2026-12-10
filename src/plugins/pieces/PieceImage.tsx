import type { ReactNode } from "react";

type Props = {
  url?: string;
  ringColor?: string;
  className?: string;
};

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
