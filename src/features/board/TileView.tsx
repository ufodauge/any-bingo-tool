import type { TileRef } from "@any-bingo/contract/appearance.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { tileAppearanceOf, type TileAppearance } from "@any-bingo/engine/appearance.ts";
import { isGrabbable, previewPress } from "@any-bingo/engine/gestures.ts";
import type { EngineScope } from "@any-bingo/engine/scope.ts";
import { isTileMovable } from "@any-bingo/engine/tileMove.ts";
import type { ToolEntry } from "@any-bingo/engine/tools.ts";
import { useAtomValue, useSetAtom } from "jotai";
import { useRef, type CSSProperties, type ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { useLongPress } from "#/core/dom/useLongPress.ts";
import { useTimeout } from "#/core/effects/useTimeout.ts";
import { cssColorOf } from "#/core/view/color.ts";
import { useIconResources } from "#/core/view/context.ts";
import { useDropCandidate, useGrabSource, useTileMoveSource } from "#/features/board/boardDrag.ts";
import { CellMenu } from "#/features/board/CellMenu.tsx";
import {
  isDragging,
  isPrimaryButton,
  releasePointerCaptureIfHeld,
  useToolGesture,
} from "#/features/board/gesture.ts";
import { TileHandle } from "#/features/board/TileHandle.tsx";
import {
  hideTouchControlsAtom,
  isTouchControlsTile,
  LONG_PRESS_MS,
  LONG_PRESS_SLOP_PX,
  showTouchControlsAtom,
  TOUCH_CONTROLS_SHOWN_MS,
  touchControlsTileAtom,
} from "#/features/board/touchControls.ts";
import { boardMessages } from "#/messages/board.ts";

import styles from "#/features/board/TileView.module.css";

const BADGES_VISIBLE_MAX = 4;

const BADGE_SIZE_CQW = 45;
const BADGE_STEP_CQW = 11;
const REST_CHIP_SIZE_CQW = 28;

const shiftedLeft = (cqw: number): CSSProperties => ({ translate: `${-cqw}cqw 0` });

type BadgesProps = {
  badges: TileAppearance["badges"];
  boardIndex: number;
  tile: Tile;
  entry: ToolEntry | undefined;
};

type BadgeButtonProps = {
  badge: TileAppearance["badges"][number];
  target: Target;
  grabs: boolean;
  style: CSSProperties;
};

const BadgeButton = ({ badge, target, grabs, style }: BadgeButtonProps): ReactNode => {
  const resources = useIconResources();
  const ref = useRef<HTMLButtonElement>(null);
  const { isGrabbed } = useGrabSource({ ref, target, grabbable: grabs });
  const url = badge.resource === undefined ? undefined : resources[badge.resource]?.url;
  return (
    <button
      type="button"
      ref={ref}
      data-badge={badge.id}
      data-interactive={grabs ? "" : undefined}
      data-grabbable={grabs ? "" : undefined}
      data-grabbed={isGrabbed ? "" : undefined}
      tabIndex={grabs ? 0 : -1}
      className={styles.badge}
      style={style}
      onPointerDown={(e) => {
        if (grabs) e.stopPropagation();
      }}
      onPointerUp={(e) => {
        if (grabs) e.stopPropagation();
      }}
      onClick={(e) => {
        if (grabs) e.stopPropagation();
      }}
    >
      {url === undefined ? "?" : <img draggable={false} src={url} alt="" />}
    </button>
  );
};

const Badges = ({ badges, boardIndex, tile, entry }: BadgesProps): ReactNode => {
  const shown = badges.slice(0, BADGES_VISIBLE_MAX);
  const rest = badges.length - shown.length;
  const chipShift = (shown.length - 1) * BADGE_STEP_CQW + BADGE_SIZE_CQW - REST_CHIP_SIZE_CQW / 2;
  const targetOf = (badgeId: string): Target => ({
    kind: "badge",
    boardIndex,
    key: tile.key,
    badgeId,
  });
  const scope = useAtomValue(engineScopeAtom);
  return (
    <>
      {shown.map((badge, i) => {
        const grabs = entry !== undefined && isGrabbable(scope, entry, targetOf(badge.id));
        return (
          <BadgeButton
            key={badge.id}
            badge={badge}
            target={targetOf(badge.id)}
            grabs={grabs}
            style={
              {
                ...shiftedLeft(i * BADGE_STEP_CQW),
                inlineSize: `${BADGE_SIZE_CQW}cqw`,
                blockSize: `${BADGE_SIZE_CQW}cqw`,
                fontSize: "26cqw",
                ...(badge.ring && { "--badge-ring": cssColorOf(badge.ring) }),
              } as CSSProperties
            }
          />
        );
      })}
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
    </>
  );
};

type ContentProps = { appearance: TileAppearance; defaultResource: number | undefined };

const TileContent = ({ appearance, defaultResource }: ContentProps): ReactNode => {
  const resources = useIconResources();
  const content =
    appearance.content ??
    (defaultResource === undefined
      ? ({ kind: "none" } as const)
      : ({ kind: "resource", index: defaultResource } as const));
  switch (content.kind) {
    case "concealed":
      return <span className={styles.concealed}>{content.label}</span>;
    case "none":
      return null;
    case "resource": {
      const url = resources[content.index]?.url;
      return url === undefined ? null : (
        <img data-testid="tile-content" draggable={false} src={url} alt="" />
      );
    }
  }
};

const hasJudge = (scope: EngineScope): boolean =>
  scope.resolution.active.plugins.some((plugin) => plugin.judge !== undefined);

type PromptPick = { readonly label: string; readonly pick: () => void };

type Props = {
  boardIndex: number;
  tile: Tile;
  tileIndex: number;
  defaultResource: number | undefined;
  entry: ToolEntry | undefined;
  promptPick: PromptPick | undefined;
};

export const TileView = ({
  boardIndex,
  tile,
  tileIndex,
  defaultResource,
  entry,
  promptPick,
}: Props): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const gesture = useToolGesture();
  const tileRef: TileRef = { boardIndex, tile, tileIndex };
  const appearance = tileAppearanceOf(scope, tileRef);
  const target: Target = { kind: "tile", boardIndex, key: tile.key };
  const listens = entry?.tool.listensTo.includes("tile") === true && promptPick === undefined;
  const verdict =
    listens && entry !== undefined && hasJudge(scope)
      ? previewPress(scope, entry, target)
      : undefined;
  const ringed = appearance.ring !== undefined;
  const note = appearance.hidesNote === true ? undefined : appearance.note;
  const movable = isTileMovable(scope, { boardIndex, key: tile.key });
  const ref = useRef<HTMLDivElement>(null);
  const { isGrabbed } = useTileMoveSource({ ref, target, movable });
  const { isCandidate } = useDropCandidate({ ref, target });
  const marks = isCandidate ? [...appearance.marks, "candidate"] : appearance.marks;

  const at = { boardIndex, key: tile.key };
  const shownTile = useAtomValue(touchControlsTileAtom);
  const showTouchControls = useSetAtom(showTouchControlsAtom);
  const hideTouchControls = useSetAtom(hideTouchControlsAtom);
  const controlsShown = isTouchControlsTile(shownTile, at);
  const hideTimeout = useTimeout();
  const longPress = useLongPress({
    durationMs: LONG_PRESS_MS,
    slopPx: LONG_PRESS_SLOP_PX,
    onLongPress: () => {
      showTouchControls(at);
      hideTimeout.start(TOUCH_CONTROLS_SHOWN_MS, () => hideTouchControls(at));
    },
  });
  const pressTool = (): void => {
    if (listens && entry !== undefined) {
      gesture.press(entry, target);
      gesture.release(entry, target);
    }
  };

  return (
    <div
      ref={ref}
      className={styles.tile}
      data-tile={tile.key}
      data-ringed={ringed ? "" : undefined}
      data-marks={marks.length > 0 ? marks.join(" ") : undefined}
      data-press={verdict?.kind === "deny" ? verdict.strength : undefined}
      data-grabbed={isGrabbed ? "" : undefined}
      data-controls-shown={controlsShown ? "" : undefined}
      data-prompt={promptPick === undefined ? undefined : ""}
      data-preview={appearance.preview === undefined ? undefined : ""}
      title={promptPick?.label}
      onClick={() => {
        if (longPress.consumeLongPress()) return;
        if (promptPick !== undefined) promptPick.pick();
        else if (listens && entry !== undefined) gesture.click(entry, target);
      }}
      onPointerDown={(e) => {
        if (e.pointerType === "touch") {
          if (!controlsShown) hideTouchControls();
          longPress.begin(e);
          return;
        }
        if (!listens || entry === undefined || !isPrimaryButton(e)) return;
        releasePointerCaptureIfHeld(e.currentTarget, e.pointerId);
        gesture.press(entry, target);
      }}
      onPointerMove={(e) => {
        if (e.pointerType === "touch") longPress.move(e);
      }}
      onPointerEnter={(e) => {
        if (listens && entry !== undefined && isDragging(e)) gesture.enter(entry, target);
      }}
      onPointerUp={(e) => {
        if (e.pointerType === "touch") {
          if (longPress.finish() === "tap") pressTool();
          return;
        }
        if (listens && entry !== undefined) gesture.release(entry, target);
      }}
      onPointerCancel={() => longPress.cancel()}
      onContextMenu={(e) => {
        if ((e.nativeEvent as Partial<PointerEvent>).pointerType === "touch") e.preventDefault();
      }}
      style={
        {
          "--tile-bg": cssColorOf(appearance.background ?? { kind: "token", token: "unpainted" }),
          ...(appearance.ring && { "--tile-ring": cssColorOf(appearance.ring) }),
          ...(appearance.preview && { "--tile-preview": cssColorOf(appearance.preview) }),
          gridColumn: `${tile.x + 1} / span ${tile.width}`,
          gridRow: `${tile.y + 1} / span ${tile.height}`,
        } as CSSProperties
      }
    >
      <div className={styles.content} data-ringed={ringed ? "" : undefined}>
        <TileContent appearance={appearance} defaultResource={defaultResource} />
      </div>
      {(appearance.badges.length > 0 || note !== undefined) && (
        <div className={styles.attached}>
          <Badges badges={appearance.badges} boardIndex={boardIndex} tile={tile} entry={entry} />
          {note !== undefined && (
            <span className={styles.note} data-note>
              {note}
            </span>
          )}
        </div>
      )}
      {appearance.afterimage !== undefined && (
        <span
          key={appearance.afterimage.id}
          className={styles.afterimage}
          style={{ "--afterimage": cssColorOf(appearance.afterimage.color) } as CSSProperties}
        />
      )}
      {movable && <TileHandle />}
      <CellMenu boardIndex={boardIndex} tile={tile} tileIndex={tileIndex} />
    </div>
  );
};
