import { useAtomValue, useStore } from "jotai";
import { useMemo, type CSSProperties, type ReactNode } from "react";

import { useActiveToolAtom, useIconItemsAtom, usePlugins } from "#/core/plugin/context.tsx";
import { composeAppearance, selectDecorators } from "#/core/plugin/decorate.ts";
import type { StateOwner, TileBadge, TileContext } from "#/core/plugin/definePlugin.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { beginPointerTransaction } from "#/core/state/queryParams.ts";
import { resolveTool } from "#/core/tool/tools.ts";
import { useTools } from "#/core/tool/useTools.ts";
import type { Tile, Topology } from "#/core/topology/topology.ts";
import { CellMenu } from "#/core/board/CellMenu.tsx";

const RING_WIDTH = "max(4px, calc(var(--cell-size, 0px) * 0.08))";

const ringShadow = (color: string): string =>
  `inset 0 0 0 ${RING_WIDTH} ${color}, inset 0 0 0 calc(${RING_WIDTH} + 1px) color-mix(in oklab, var(--color-base-content) 40%, transparent)`;

const BADGES_VISIBLE_MAX = 4;

const BADGE_SIZE_CQW = 45;
const BADGE_STEP_CQW = 11;
const REST_CHIP_SIZE_CQW = 28;

const contentPadding = (ringed: boolean): string =>
  ringed ? `calc(0.25rem + ${RING_WIDTH})` : "0.25rem";

const STACK_AREA: CSSProperties = { gridArea: "1 / 1" };

type BadgesProps = {
  badges: readonly TileBadge[];
  onBadge?: (badge: TileBadge) => void;
};

const Badges = ({ badges, onBadge }: BadgesProps): ReactNode => {
  const shown = badges.slice(0, BADGES_VISIBLE_MAX);
  const rest = badges.length - shown.length;
  const circle = "rounded-full overflow-hidden box-border grid place-items-center";
  const shiftedLeft = (cqw: number): CSSProperties => ({
    ...STACK_AREA,
    placeSelf: "end",
    translate: `${-cqw}cqw 0`,
  });
  const chipShift = (shown.length - 1) * BADGE_STEP_CQW + BADGE_SIZE_CQW - REST_CHIP_SIZE_CQW / 2;
  return (
    <div
      className="pointer-events-none grid"
      style={{ ...STACK_AREA, containerType: "inline-size" }}
    >
      {shown.map((badge, i) => (
        <button
          type="button"
          key={badge.id}
          data-badge={badge.id}
          tabIndex={onBadge ? 0 : -1}
          className={`${circle} bg-base-100 text-base-content/60 p-0 ${
            onBadge ? "pointer-events-auto cursor-pointer" : ""
          }`}
          style={{
            ...shiftedLeft(i * BADGE_STEP_CQW),
            width: `${BADGE_SIZE_CQW}cqw`,
            height: `${BADGE_SIZE_CQW}cqw`,
            fontSize: "26cqw",
            lineHeight: 1,
            border: badge.ringColor ? `3px solid ${badge.ringColor}` : "1px solid transparent",
            boxShadow: "0 0 0 1px color-mix(in oklab, var(--color-base-content) 40%, transparent)",
          }}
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
            <img draggable={false} src={badge.imageUrl} alt="" className="size-full object-cover" />
          )}
        </button>
      ))}
      {rest > 0 && (
        <span
          className={`${circle} bg-neutral text-neutral-content font-bold`}
          style={{
            ...shiftedLeft(chipShift),
            width: `${REST_CHIP_SIZE_CQW}cqw`,
            height: `${REST_CHIP_SIZE_CQW}cqw`,
            fontSize: "15cqw",
            lineHeight: 1,
          }}
        >
          +{rest}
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
  className?: string;
};

export const TileView = ({
  boardIndex,
  tile,
  tileIndex,
  topology,
  url,
  className,
}: Props): ReactNode => {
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

  return (
    <div
      className={`group outline-base-300 grid h-full cursor-pointer grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] rounded-md outline-2 select-none ${
        className ?? ""
      }`}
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
      style={{
        anchorScope: "all",
        backgroundColor: appearance.background,
        ...(appearance.ring && { boxShadow: ringShadow(appearance.ring.color) }),
        gridColumn: `${tile.x + 1} / span ${tile.width}`,
        gridRow: `${tile.y + 1} / span ${tile.height}`,
      }}
    >
      <div
        className="flex min-h-0 min-w-0 items-center justify-center"
        style={{ ...STACK_AREA, padding: contentPadding(appearance.ring !== undefined) }}
      >
        {appearance.content.kind === "concealed" ? (
          <span className="text-base-content/50 grid text-xl">{appearance.content.label}</span>
        ) : (
          <div className="flex h-full place-content-center">
            {(appearance.content.url ?? url) !== undefined && (
              <img
                draggable={false}
                src={appearance.content.url ?? url}
                alt={`cell-${tileIndex}`}
                className="object-scale-down"
              />
            )}
          </div>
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
