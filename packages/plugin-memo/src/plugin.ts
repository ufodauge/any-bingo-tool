import { NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { textInputOf } from "@any-bingo/contract/view.ts";

import { memoMessages } from "#/messages.ts";
import { noteAt, writeNote } from "#/rows.ts";
import { memoState, type NoteRows } from "#/state.ts";

type MemoIntent = {
  readonly kind: "write";
  readonly boardIndex: number;
  readonly key: number;
};

type MemoShape = {
  readonly state: NoteRows;
  readonly intent: MemoIntent;
};

type MemoContext = ContextOf<MemoShape>;

const writeOps = (ctx: MemoContext, { boardIndex, key }: MemoIntent, text: string) => {
  const next = writeNote(ctx.state, boardIndex, key, text);
  return next === ctx.state ? NO_OPS : [ctx.setState(next)];
};

export const memoPlugin = definePlugin<MemoShape>({
  id: "memo",
  tag: 25,
  label: memoMessages.label,
  icon: "sticky-note",
  state: memoState,
  layer: "mark",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const note = noteAt(ctx.state, boardIndex, tile.key);
    return note === "" ? undefined : { note };
  },
  views: {
    cellMenu: (ctx, { boardIndex, tile }) => ({
      label: memoMessages.section,
      icon: "sticky-note",
      children: [
        {
          kind: "text-field",
          label: memoMessages.field,
          value: noteAt(ctx.state, boardIndex, tile.key),
          multiline: true,
          intent: { kind: "write", boardIndex, key: tile.key },
        },
      ],
    }),
  },
  handleIntent: (ctx, intent, input) => {
    const text = textInputOf(input);
    return text === undefined ? NO_OPS : writeOps(ctx, intent, text);
  },
});
