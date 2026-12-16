import { definePlugin } from "@any-bingo/contract/plugin.ts";

import { emptyContentsMessages } from "#/messages.ts";

type EmptyContentsShape = Record<never, never>;

export const emptyContentsPlugin = definePlugin<EmptyContentsShape>({
  id: "empty-contents",
  label: emptyContentsMessages.label,
  icon: "square-dashed",
  layer: "content",
  decorateTile: () => ({ content: { kind: "none" } }),
});
