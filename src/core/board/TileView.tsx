import type { Tile, Topology } from "@any-bingo/contract/topology/topology.ts";
import { useAtomValue, useStore } from "jotai";
import { useMemo, type CSSProperties, type ReactNode } from "react";

import { CellMenu } from "#/core/board/CellMenu.tsx";
import { useActiveToolAtom, useIconItemsAtom, usePlugins } from "#/core/plugin/context.ts";
import { composeAppearance, selectDecorators } from "#/core/plugin/decorate.ts";
import type { StateOwner, TileBadge, TileContext } from "#/core/plugin/definePlugin.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { beginPointerTransaction } from "#/core/state/queryParams.ts";
import { resolveTool } from "#/core/tool/tools.ts";
import { useTools } from "#/core/tool/useTools.ts";
import { boardMessages } from "#/messages/board.ts";

import styles from "#/core/board/TileView.module.css";

const BADGES_VISIBLE_MAX = 4;

const BADGE_SIZE_CQW = 45;
const BADGE_STEP_CQW = 11;
const REST_CHIP_SIZE_CQW = 28;

type BadgesProps = {
  badges: readonly TileBadge[];
  onBadge?: (badge: TileBadge) => void;
};

const shiftedLeft = (cqw: number): CSSProperties => ({ translate: `${-cqw}cqw 0` });

const Badges = ({ badges, onBadge }: BadgesProps): ReactNode => {
  const shown = badges.slice(0, BADGES_VISIBLE_MAX);
  const rest = badges.length - shown.length;
  const chipShift = (shown.length - 1) * BADGE_STEP_CQW + BADGE_SIZE_CQW - REST_CHIP_SIZE_CQW / 2;
  return (
    <div className={styles.badges}>
      {shown.map((badge, i) => (
        <button
          type="button"
          key={badge.id}
          data-badge={badge.id}
          data-interactive={onBadge ? "" : undefined}
          tabIndex={onBadge ? 0 : -1}
          className={styles.badge}
          style={
            {
              ...shiftedLeft(i * BADGE_STEP_CQW),
              inlineSize: `${BADGE_SIZE_CQW}cqw`,
              blockSize: `${BADGE_SIZE_CQW}cqw`,
              fontSize: "26cqw",
              ...(badge.ringColor && { "--badge-ring": badge.ringColor }),
            } as CSSProperties
          }
          onPointerDown={(e) => onBadge && e.stopPropagation()}
          onClick={(e) => {
            if (onBadge) {
              e.stopPropagation();
              onBadge(badge);
            }
          }}
        >
          {badge.imageUrl === undefined ? (
            "?"
          ) : (
            <img draggable={false} src={badge.imageUrl} alt="" />
          )}
        </button>
      ))}
      {rest > 0 && (
        <span
          className={styles.rest}
          style={{
            ...shiftedLeft(chipShift),
            inlineSize: `${REST_CHIP_SIZE_CQW}cqw`,
            blockSize: `${REST_CHIP_SIZE_CQW}cqw`,
            fontSize: "15cqw",
          }}
        >
          {boardMessages.hiddenTileCount(rest)}
        </span>
      )}
    </div>
  );
};

type Props = {
  boardIndex: number;
  tile: Tile;
  tileIndex: number;
  topology: Topology;
  url: string | undefined;
};

export const TileView = ({ boardIndex, tile, tileIndex, topology, url }: Props): ReactNode => {
  const plugins = usePlugins();
  const status = useAtomValue(gameStatusAtom);
  const store = useStore();
  const toolId = useAtomValue(useActiveToolAtom());
  const iconItems = useAtomValue(useIconItemsAtom());

  const decorators = useMemo(() => selectDecorators(plugins), [plugins]);
  const tools = useTools();
  const tool = useMemo(() => resolveTool(tools, toolId), [tools, toolId]);

  const ctx: TileContext = {
    boardIndex,
    tile,
    tileIndex,
    palette: status.core.palette,
    iconUrls: iconItems.map((item) => item.url),
    get: <T,>(plugin: StateOwner<T>): T =>
      (plugin.tag === undefined ? undefined : (status.sections[plugin.tag] as T | undefined)) ??
      (plugin.state?.empty() as T),
  };
  const appearance = composeAppearance(decorators, ctx);

  const emit = (kind: "click" | "down" | "drag-enter") =>
    tool?.onTile?.({ kind, boardIndex, topology, tile, store });

  const ringed = appearance.ring !== undefined;
  const imageUrl =
    appearance.content.kind === "concealed" ? undefined : (appearance.content.url ?? url);

  return (
    <div
      className={styles.tile}
      data-ringed={ringed ? "" : undefined}
      onClick={() => emit("click")}
      onPointerDown={(e) => {
        if (e.button !== 0 || tool?.onTile === undefined) {
          return;
        }
        beginPointerTransaction();
        emit("down");
      }}
      onPointerEnter={(e) => {
        if (e.buttons === 1) {
          emit("drag-enter");
        }
      }}
      style={
        {
          backgroundColor: appearance.background,
          ...(appearance.ring && { "--tile-ring": appearance.ring.color }),
          gridColumn: `${tile.x + 1} / span ${tile.width}`,
          gridRow: `${tile.y + 1} / span ${tile.height}`,
        } as CSSProperties
      }
    >
      <div className={styles.content} data-ringed={ringed ? "" : undefined}>
        {appearance.content.kind === "concealed" ? (
          <span className={styles.concealed}>{appearance.content.label}</span>
        ) : (
          imageUrl !== undefined && (
            <img draggable={false} src={imageUrl} alt={boardMessages.cellImageAlt(tileIndex)} />
          )
        )}
      </div>
      {appearance.badges !== undefined && appearance.badges.length > 0 && (
        <Badges
          badges={appearance.badges}
          onBadge={
            tool?.onBadge &&
            ((badge) => tool.onBadge?.({ boardIndex, topology, tile, badgeId: badge.id, store }))
          }
        />
      )}
      <CellMenu boardIndex={boardIndex} topology={topology} tile={tile} />
    </div>
  );
};
