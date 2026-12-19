import type { TileRef } from "@any-bingo/contract/appearance.ts";
import type { Topology } from "@any-bingo/contract/topology/topology.ts";
import {
  featureTileAppearanceOf,
  tileAppearanceOf,
  type TileAppearance,
} from "@any-bingo/engine/appearance.ts";
import { movingTagsOf } from "@any-bingo/engine/tileMove.ts";
import { useAtomValue } from "jotai";
import type { CSSProperties, ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { cssColorOf } from "#/core/view/color.ts";
import { useIconResources } from "#/core/view/context.ts";
import type { Grab } from "#/features/board/boardDrag.ts";

import styles from "#/features/board/GhostView.module.css";

type Props = { grab: Grab; topology: Topology; boardIndex: number };

type BadgeProps = { badge: TileAppearance["badges"][number] };

const BadgeFace = ({ badge }: BadgeProps): ReactNode => {
  const resources = useIconResources();
  const url = badge.resource === undefined ? undefined : resources[badge.resource]?.url;
  return (
    <span
      data-badge={badge.id}
      className={styles.badge}
      style={badge.ring ? ({ "--badge-ring": cssColorOf(badge.ring) } as CSSProperties) : undefined}
    >
      {url === undefined ? "?" : <img draggable={false} src={url} alt="" />}
    </span>
  );
};

const TileFace = ({ appearance }: { appearance: TileAppearance }): ReactNode => {
  const resources = useIconResources();
  const { content } = appearance;
  const url = content?.kind === "resource" ? resources[content.index]?.url : undefined;
  return (
    <div
      className={styles.tile}
      data-ringed={appearance.ring === undefined ? undefined : ""}
      style={
        {
          backgroundColor: cssColorOf(
            appearance.background ?? { kind: "token", token: "unpainted" },
          ),
          ...(appearance.ring && { "--tile-ring": cssColorOf(appearance.ring) }),
        } as CSSProperties
      }
    >
      {url !== undefined && <img className={styles.content} draggable={false} src={url} alt="" />}
      <div className={styles.badges}>
        {appearance.badges.map((badge) => (
          <BadgeFace key={badge.id} badge={badge} />
        ))}
      </div>
    </div>
  );
};

export const GhostView = ({ grab, topology, boardIndex }: Props): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const { target } = grab;
  if (target.kind !== "tile" && target.kind !== "badge") return null;
  if (grab.kind === "tool" && grab.ghost === undefined) return null;
  const tileIndex = topology.tiles.findIndex(({ key }) => key === target.key);
  const tile = topology.tiles[tileIndex];
  if (tile === undefined) return null;
  const at: TileRef = { boardIndex, tile, tileIndex };

  if (grab.kind === "tile-move") {
    return <TileFace appearance={featureTileAppearanceOf(scope, at, movingTagsOf(scope))} />;
  }
  const badge =
    target.kind === "badge"
      ? tileAppearanceOf(scope, at).badges.find(({ id }) => id === target.badgeId)
      : undefined;
  return badge === undefined ? null : <BadgeFace badge={badge} />;
};
