import { useAtomValue, useStore } from "jotai";
import { useMemo, type CSSProperties, type ReactNode } from "react";

import { useActiveToolAtom, useIconItemsAtom, usePlugins } from "../plugin/context";
import { composeAppearance, selectDecorators } from "../plugin/decorate";
import type { StateOwner, TileBadge, TileContext } from "../plugin/definePlugin";
import { gameStatusAtom } from "../state/gameStatus";
import { beginPointerTransaction } from "../state/queryParams";
import { resolveTool } from "../tool/tools";
import { useTools } from "../tool/useTools";
import type { Tile, Topology } from "../topology/topology";
import { CellMenu } from "./CellMenu";

/**
 * 縁どりの太さ。セル幅 (BoardView が --cell-size に入れる) の 8% で、細くなりすぎないよう 4px を下限にする
 */
const RING_WIDTH = "max(4px, calc(var(--cell-size, 0px) * 0.08))";

/**
 * 縁どりの box-shadow。先に書いたものが手前に描かれる。
 * 塗り色と同じ色の縁どりでも境目が見えるよう、リングの内側に base-content の薄い線を 1px 重ねる
 */
const ringShadow = (color: string): string =>
  `inset 0 0 0 ${RING_WIDTH} ${color}, inset 0 0 0 calc(${RING_WIDTH} + 1px) color-mix(in oklab, var(--color-base-content) 40%, transparent)`;

/** 重ねて見せるバッジの数。これを超えた分は「+n」にまとめる */
const BADGES_VISIBLE_MAX = 4;

type BadgesProps = {
  badges: readonly TileBadge[];
  /** 押せるか (選択中のツールが onBadge を持つとき) */
  onBadge?: (badge: TileBadge) => void;
};

/**
 * 右下に重ねる丸いバッジ。大きさ・ずらし幅・文字はタイル幅 (cqw) に比例させ、JS で測らない。
 * 押せないときは pointer-events を切って、下のタイルの操作を邪魔しない
 */
const Badges = ({ badges, onBadge }: BadgesProps): ReactNode => {
  const shown = badges.slice(0, BADGES_VISIBLE_MAX);
  const rest = badges.length - shown.length;
  const circle = "absolute rounded-full overflow-hidden box-border grid place-items-center";
  const position = (i: number): CSSProperties => ({
    width: "45cqw",
    height: "45cqw",
    right: `${i * 11}cqw`,
    bottom: "0",
    fontSize: "26cqw",
    lineHeight: 1,
  });
  return (
    <div className="pointer-events-none absolute inset-0" style={{ containerType: "inline-size" }}>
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
            ...position(i),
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
        // 重なった束の左端にかぶせる小さな丸。数は束に入らなかった分
        <span
          className={`${circle} bg-neutral text-neutral-content font-bold`}
          style={{
            width: "28cqw",
            height: "28cqw",
            right: `${(shown.length - 1) * 11 + 45 - 14}cqw`,
            bottom: 0,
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
  /** topology.tiles の添字 (= 中身の割り当て順) */
  tileIndex: number;
  topology: Topology;
  /** 中身のアイコンの画像 URL */
  url: string;
  className?: string;
};

/**
 * 1 つのタイルを描く。見た目は decorateTile を順に重ねて決め、クリック・ペイントは選択中のツールへ渡す。
 * 背景色・伏せる・メニュー・操作の分岐をここ 1 か所に集めて、機能ごとにセルの部品を作り分けないようにする
 */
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
      className={`group outline-base-300 relative flex h-full cursor-pointer items-center justify-center rounded-md p-1 outline-2 select-none ${
        className ?? ""
      }`}
      onClick={() => emit("click")}
      onPointerDown={(e) => {
        if (e.button !== 0 || tool?.onTile === undefined) {
          return;
        }
        // ドラッグ全体を 1 回の undo にまとめる。最初のマスもここで処理する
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
        // 縁どりがあるときは、アイコンがリングに重ならないよう内側の余白 (p-1 = 4px) を太さぶん広げる
        ...(appearance.ring && {
          boxShadow: ringShadow(appearance.ring.color),
          padding: `calc(0.25rem + ${RING_WIDTH})`,
        }),
        gridColumn: `${tile.x + 1} / span ${tile.width}`,
        gridRow: `${tile.y + 1} / span ${tile.height}`,
      }}
    >
      {appearance.content.kind === "concealed" ? (
        <span className="text-base-content/50 grid text-xl">{appearance.content.label}</span>
      ) : (
        <div className="flex h-full place-content-center">
          <img
            draggable={false}
            src={url}
            alt={`cell-${tileIndex}`}
            className="object-scale-down"
          />
        </div>
      )}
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
