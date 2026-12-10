import type { TileDecorator } from "../../core/plugin/definePlugin";
import { fillPlugin } from "../fill";

/** アイコンを隠している間の未塗りマスの色 */
export const CONCEALED_COLOR = "var(--color-base-300)";

/** 伏せるボードの、まだ塗っていないタイルを伏せる。伏せている間は割り当て順の添字を出す */
export const decorateConceal: TileDecorator<number> = (app, ctx, hiddenBoardBits) => {
  if ((hiddenBoardBits & (1 << ctx.boardIndex)) === 0) {
    return app;
  }
  const painted = ctx.get(fillPlugin)[ctx.boardIndex]?.[ctx.tile.key] ?? 0;
  if (painted !== 0) {
    return app;
  }
  return {
    ...app,
    background: CONCEALED_COLOR,
    content: { kind: "concealed", label: String(ctx.tileIndex) },
  };
};
