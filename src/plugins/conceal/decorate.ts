import type { TileDecorator } from "#/core/plugin/definePlugin.ts";
import { fillPlugin } from "#/plugins/fill/index.tsx";

export const CONCEALED_COLOR = "var(--color-border-strong)";

const isBoardHidden = (hiddenBoardBits: number, boardIndex: number): boolean =>
  (hiddenBoardBits & (1 << boardIndex)) !== 0;

export const decorateConceal: TileDecorator<number> = (app, ctx, hiddenBoardBits) => {
  if (!isBoardHidden(hiddenBoardBits, ctx.boardIndex)) {
    return app;
  }
  const isPainted = (ctx.get(fillPlugin)[ctx.boardIndex]?.[ctx.tile.key] ?? 0) !== 0;
  if (isPainted) {
    return app;
  }
  return {
    ...app,
    background: CONCEALED_COLOR,
    content: { kind: "concealed", label: String(ctx.tileIndex) },
  };
};
