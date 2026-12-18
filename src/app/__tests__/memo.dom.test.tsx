import { concealMessages } from "@any-bingo/plugin-conceal/messages.ts";
import { memoMessages } from "@any-bingo/plugin-memo/messages.ts";
import { piecesMessages } from "@any-bingo/plugin-pieces/messages.ts";
// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  clickOn,
  closeSettings,
  enablePlugin,
  openApp,
  openSettings,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";

stubBrowserBetweenTests();

const KEY = 24;

const openMenuOf = (app: RenderedApp, key: number): HTMLElement => {
  const trigger = within(app.tile(0, key)).getByRole("button", { name: "マスのメニュー" });
  fireEvent.click(trigger);
  return document.getElementById(trigger.getAttribute("popovertarget")!)!;
};

const fieldOf = (app: RenderedApp): HTMLTextAreaElement =>
  within(openMenuOf(app, KEY)).getByLabelText(memoMessages.field);

const typeNote = (app: RenderedApp, text: string): void => {
  const field = fieldOf(app);
  fireEvent.change(field, { target: { value: text } });
  fireEvent.blur(field);
};

const noteElementOf = (app: RenderedApp): HTMLElement | null =>
  app.tile(0, KEY).querySelector("[data-note]");

const noteOf = (app: RenderedApp): string | undefined =>
  noteElementOf(app)?.textContent ?? undefined;

const withMemo = (): RenderedApp => {
  const app = openApp();
  enablePlugin(memoMessages.label);
  return app;
};

describe("メモ", () => {
  test("マスのメニューで入れた文字が、改行を保ってマスに出る", () => {
    const app = withMemo();
    expect(noteOf(app)).toBeUndefined();

    typeNote(app, "ひとり\nふたり");

    expect(noteOf(app)).toBe("ひとり\nふたり");
  });

  test("入力しただけでは書き込まれず、確定 (フォーカスが外れる) で 1 手になる", () => {
    const app = withMemo();

    const field = fieldOf(app);
    for (const value of ["ひ", "ひと", "ひとり"]) fireEvent.change(field, { target: { value } });
    expect(noteOf(app)).toBeUndefined();
    fireEvent.blur(field);
    expect(noteOf(app)).toBe("ひとり");
    pressButton("元に戻す");

    expect(noteOf(app)).toBeUndefined();
  });

  test("Enter は確定せず、Ctrl+Enter で確定する", () => {
    const app = withMemo();
    const field = fieldOf(app);
    fireEvent.change(field, { target: { value: "あ\nい" } });

    fireEvent.keyDown(field, { key: "Enter" });
    expect(noteOf(app)).toBeUndefined();
    fireEvent.keyDown(field, { key: "Enter", ctrlKey: true });

    expect(noteOf(app)).toBe("あ\nい");
  });

  test("空にすると、マスから消える", () => {
    const app = withMemo();
    typeNote(app, "ひとり");
    const field = within(document.body).getByLabelText(memoMessages.field);
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.blur(field);
    expect(noteOf(app)).toBeUndefined();
  });

  test("バッジがあるマスでは、バッジの下に出る", () => {
    const app = withMemo();
    enablePlugin(piecesMessages.label);
    pressButton(piecesMessages.placeTool);
    clickOn(app.tile(0, KEY));

    typeNote(app, "ひとり");

    const note = noteElementOf(app);
    expect(note?.textContent).toBe("ひとり");
    expect(note?.previousElementSibling).toBe(app.badge(0, KEY));
    expect(note?.parentElement).toBe(app.badge(0, KEY).parentElement);
  });

  test("盤面を伏せているマスでは、メモを出さない", () => {
    const app = withMemo();
    typeNote(app, "ひとり");
    enablePlugin(concealMessages.label);
    expect(noteOf(app)).toBe("ひとり");

    openSettings();
    pressButton(concealMessages.hideIconsLeft);
    closeSettings();

    expect(noteOf(app)).toBeUndefined();
  });
});
