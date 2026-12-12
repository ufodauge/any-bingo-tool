import type { ErasedPlugin, TileAppearance, TileContext } from "#/core/plugin/definePlugin.ts";

export const INITIAL_APPEARANCE: TileAppearance = {
  background: "var(--color-base-100)",
  content: { kind: "icon" },
};

const decorateOrderOf = (plugin: ErasedPlugin): number => plugin.decorateOrder ?? 0;

export const selectDecorators = (plugins: readonly ErasedPlugin[]): ErasedPlugin[] =>
  plugins
    .filter((plugin) => plugin.decorateTile !== undefined)
    .toSorted((a, b) => decorateOrderOf(a) - decorateOrderOf(b));

export const composeAppearance = (
  decorators: readonly ErasedPlugin[],
  ctx: TileContext,
): TileAppearance =>
  decorators.reduce(
    (app, plugin) => plugin.decorateTile!(app, ctx, ctx.get(plugin)),
    INITIAL_APPEARANCE,
  );
