import type { ColorRef } from "@any-bingo/contract/color.ts";
import type { CSSProperties, ReactNode } from "react";

import { cssColorOf } from "#/core/view/color.ts";
import { useIconResources } from "#/core/view/context.ts";

import styles from "#/core/view/ResourceImage.module.css";

type Props = {
  resource?: number;
  ring?: ColorRef;
};

export const ResourceImage = ({ resource, ring }: Props): ReactNode => {
  const item = useIconResources()[resource ?? -1];
  return (
    <span
      className={styles.image}
      style={ring === undefined ? undefined : ({ "--ring": cssColorOf(ring) } as CSSProperties)}
    >
      {item === undefined ? null : <img draggable={false} src={item.url} alt="" />}
    </span>
  );
};
