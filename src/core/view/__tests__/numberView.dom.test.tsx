/// <reference types="node" />
// @vitest-environment jsdom
import type { ViewNode } from "@any-bingo/contract/view.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import { PluginViews } from "#/core/view/PluginViews.tsx";

afterEach(cleanup);

const LABEL = "number";
const OPTIONS_BEYOND_SELECT = 100;

const numberNode = (max: number): ViewNode<string> => ({
  kind: "number",
  icon: "hash",
  label: LABEL,
  value: 5,
  min: 1,
  max,
  intent: "set",
});

const show = (nodes: readonly ViewNode<string>[]) => {
  const onIntent = vi.fn();
  render(<PluginViews nodes={nodes} onIntent={onIntent} />);
  return onIntent;
};

describe("数の入力", () => {
  test("選択肢が少ないときは、選んだ時点で値を送る", () => {
    const onIntent = show([numberNode(9)]);
    fireEvent.change(screen.getByRole("combobox", { name: LABEL }), { target: { value: "7" } });
    expect(onIntent).toHaveBeenCalledWith("set", { kind: "number", value: 7 });
  });

  test("選択肢が多いときは、入力の途中では送らず、確定したときだけ送る", () => {
    const onIntent = show([numberNode(OPTIONS_BEYOND_SELECT)]);
    const input = screen.getByRole("spinbutton", { name: LABEL });
    fireEvent.change(input, { target: { value: "1" } });
    fireEvent.change(input, { target: { value: "15" } });
    expect(onIntent).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onIntent).toHaveBeenCalledExactlyOnceWith("set", { kind: "number", value: 15 });
  });

  test("値が変わっていなければ、フォーカスを外しても送らない", () => {
    const onIntent = show([numberNode(OPTIONS_BEYOND_SELECT)]);
    fireEvent.blur(screen.getByRole("spinbutton", { name: LABEL }));
    expect(onIntent).not.toHaveBeenCalled();
  });
});

describe("畳める入れ物", () => {
  test("見出しの下に子を持ち、子の入力も同じ送り先に届く", () => {
    const onIntent = show([
      { kind: "disclosure", icon: "shapes", label: "folded", children: [numberNode(9)] },
    ]);
    expect(screen.getByText("folded")).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: LABEL }), { target: { value: "2" } });
    expect(onIntent).toHaveBeenCalledWith("set", { kind: "number", value: 2 });
  });
});
