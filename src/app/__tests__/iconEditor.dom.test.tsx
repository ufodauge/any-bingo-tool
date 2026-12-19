// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, test } from "vite-plus/test";

import {
  openApp,
  openSettings,
  pressButton,
  stubBrowserBetweenTests,
} from "#/app/__tests__/domSupport.tsx";
import { iconsMessages } from "#/messages/icons.ts";

stubBrowserBetweenTests();

const editor = () =>
  within(
    within(document.body)
      .getAllByRole("dialog")
      .find((dialog) => within(dialog).queryByText(iconsMessages.title) !== null)!,
  );

const firstIconTile = (): HTMLElement =>
  editor()
    .getAllByRole("button", { pressed: false })
    .find((button) => within(button).queryByRole("img") !== null)!;

const openEditor = (): void => {
  openApp();
  openSettings();
  pressButton(iconsMessages.open);
};

const shown = (name: string): boolean => editor().queryByRole("button", { name }) !== null;

describe("出現するアイコンの編集", () => {
  test("初期状態では、何も変えない一括の操作と戻す操作を出さない", () => {
    openEditor();

    expect(shown(iconsMessages.enableAll)).toBe(false);
    expect(shown(iconsMessages.clearRequired)).toBe(false);
    expect(shown(iconsMessages.reset)).toBe(false);
    expect(shown(iconsMessages.disableAll)).toBe(true);
  });

  test("アイコンを選んでいる間だけ、選んだものの編集欄を出す", () => {
    openEditor();
    expect(editor().queryByRole("checkbox", { name: iconsMessages.columns.required })).toBeNull();

    fireEvent.click(firstIconTile());

    expect(editor().getByRole("checkbox", { name: iconsMessages.columns.required })).toBeTruthy();
  });

  test("必須を付けたときだけ、必須をすべて解除する操作が出る", () => {
    openEditor();
    fireEvent.click(firstIconTile());
    fireEvent.click(editor().getByRole("checkbox", { name: iconsMessages.columns.required }));

    expect(shown(iconsMessages.clearRequired)).toBe(true);
    expect(shown(iconsMessages.reset)).toBe(true);

    pressButton(iconsMessages.clearRequired);

    expect(shown(iconsMessages.clearRequired)).toBe(false);
  });

  test("リスト表示では、出ないアイコンの行に必須と重みの欄を出さない", () => {
    openEditor();
    fireEvent.click(editor().getByRole("radio", { name: iconsMessages.view.list }));
    const rows = () =>
      editor().queryAllByRole("checkbox", { name: iconsMessages.columns.required });
    const before = rows().length;
    const enabled = editor().getAllByRole("checkbox", { name: iconsMessages.columns.enabled });

    fireEvent.click(enabled[0]!);

    expect(rows()).toHaveLength(before - 1);
    expect(
      editor().queryAllByRole("spinbutton", { name: iconsMessages.columns.weight }),
    ).toHaveLength(before - 1);
  });
});
