import { describe, expect, test } from "vite-plus/test";

import { hotkeyOfEvent, type KeyEventLike } from "#/features/guideHotkeys.ts";

const press = (extra: Partial<KeyEventLike> = {}): KeyEventLike => ({
  key: "Enter",
  defaultPrevented: false,
  repeat: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  target: { closest: () => null },
  ...extra,
});

describe("段の帯のキー", () => {
  test("何も触っていないときの Enter は、enter のキーになる", () => {
    expect(hotkeyOfEvent(press())).toBe("enter");
    expect(hotkeyOfEvent(press({ target: null }))).toBe("enter");
  });

  test("Enter 以外のキーは結ばない", () => {
    expect(hotkeyOfEvent(press({ key: "a" }))).toBeUndefined();
  });

  test("修飾キーを伴うときと、押しっぱなしの繰り返しと、すでに処理されたときは結ばない", () => {
    for (const extra of [
      { ctrlKey: true },
      { metaKey: true },
      { altKey: true },
      { shiftKey: true },
      { repeat: true },
      { defaultPrevented: true },
    ]) {
      expect(hotkeyOfEvent(press(extra))).toBeUndefined();
    }
  });

  test("ボタンや入力欄など、Enter に自分の動きがある要素にフォーカスがあるときは結ばない", () => {
    expect(hotkeyOfEvent(press({ target: { closest: () => ({}) } }))).toBeUndefined();
  });
});
