// decorateTile の合成。タイルの見た目を、プラグインの寄与を順に重ねて 1 つに決める
// (React に依存しない純関数。TileView 以外から呼んでもよいように切り出している)
import type { ErasedPlugin, TileAppearance, TileContext } from "./definePlugin";

/** 未着色・伏せていない状態。未着色の色はテーマに追従させるため CSS 変数のまま持つ */
export const INITIAL_APPEARANCE: TileAppearance = {
  background: "var(--color-base-100)",
  content: { kind: "icon" },
};

/** decorateTile を持つプラグインを、適用する順 (decorateOrder の昇順、同じなら registry の並び順) に並べる */
export const selectDecorators = (plugins: readonly ErasedPlugin[]): ErasedPlugin[] =>
  plugins
    .map((plugin, i) => ({ plugin, i }))
    .filter(({ plugin }) => plugin.decorateTile !== undefined)
    .toSorted((a, b) => (a.plugin.decorateOrder ?? 0) - (b.plugin.decorateOrder ?? 0) || a.i - b.i)
    .map(({ plugin }) => plugin);

export const composeAppearance = (
  decorators: readonly ErasedPlugin[],
  ctx: TileContext,
): TileAppearance =>
  decorators.reduce(
    (app, plugin) => plugin.decorateTile!(app, ctx, ctx.get(plugin)),
    INITIAL_APPEARANCE,
  );
