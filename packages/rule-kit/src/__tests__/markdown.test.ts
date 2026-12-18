import { describe, expect, test } from "vite-plus/test";

import { blocksOfMarkdown, NO_SLOTS, type HandoutSlots } from "#/handout/markdown.ts";

const slots: HandoutSlots<"size" | "name", "big" | "strict", "colors"> = {
  values: { size: 7, name: "盤" },
  flags: { big: true, strict: false },
  fragments: { colors: [{ kind: "paragraph", text: "色" }] },
};

const textsOf = (markdown: string): string[] =>
  blocksOfMarkdown(markdown, slots).flatMap((block) =>
    block.kind === "paragraph" ? [block.text] : [],
  );

describe("md の書き方", () => {
  test("## は 2 段目の見出しになる", () => {
    expect(blocksOfMarkdown("## 目的\n", NO_SLOTS)).toEqual([
      { kind: "heading", level: 2, text: "目的" },
    ]);
  });

  test("段落は空行で区切り、段落の中の改行はつなぐ", () => {
    expect(textsOf("あ\nい\n\nう\n")).toEqual(["あい", "う"]);
  });

  test("- は順序なし、1. は番号付きの箇条書きになり、続きの行 (字下げ) は項目につなぐ", () => {
    expect(blocksOfMarkdown("- a\n  b\n- c\n\n1. d\n2. e\n", NO_SLOTS)).toEqual([
      { kind: "list", ordered: false, items: [{ text: "ab" }, { text: "c" }] },
      { kind: "list", ordered: true, items: [{ text: "d" }, { text: "e" }] },
    ]);
  });

  test("種類の違う箇条書きが続くと、別の箇条書きに分かれる", () => {
    const blocks = blocksOfMarkdown("- a\n1. b\n", NO_SLOTS);
    expect(blocks.map((block) => block.kind === "list" && block.ordered)).toEqual([false, true]);
  });

  test("CRLF の改行も同じに読む", () => {
    expect(blocksOfMarkdown("## 目的\r\n\r\n勝つ。\r\n", NO_SLOTS)).toHaveLength(2);
  });
});

describe("md の差し込み", () => {
  test("{{名前}} を値で置き換える", () => {
    expect(textsOf("今は {{size}} × {{size}} の{{name}}。")).toEqual(["今は 7 × 7 の盤。"]);
  });

  test("{{> 名前}} だけの行を、渡された塊に置き換え、前後の箇条書きを分ける", () => {
    expect(blocksOfMarkdown("- a\n{{> colors}}\n- b\n", slots).map(({ kind }) => kind)).toEqual([
      "list",
      "paragraph",
      "list",
    ]);
  });

  test("{{#旗}} は、旗が立っているときだけ残し、{{^旗}} は立っていないときだけ残す", () => {
    const markdown =
      "{{#big}}\n大\n{{/big}}\n\n{{#strict}}\n厳\n{{/strict}}\n\n{{^strict}}\n緩\n{{/strict}}\n";
    expect(textsOf(markdown)).toEqual(["大", "緩"]);
  });

  test("行の中の条件は、その部分だけを出し入れする", () => {
    expect(textsOf("置ける{{#strict}}。押せない{{/strict}}{{^strict}}。押せる{{/strict}}")).toEqual(
      ["置ける。押せる"],
    );
  });

  test("箇条書きの項目の行を、旗で出し入れできる", () => {
    const blocks = blocksOfMarkdown("- a\n{{#strict}}\n- b\n{{/strict}}\n- c\n", slots);
    expect(blocks).toEqual([
      { kind: "list", ordered: false, items: [{ text: "a" }, { text: "c" }] },
    ]);
  });

  test("知らない値・旗・塊の名前は例外にする", () => {
    expect(() => textsOf("{{unknown}}")).toThrow("unknown value: unknown");
    expect(() => textsOf("{{#unknown}}\nx\n{{/unknown}}\n")).toThrow("unknown flag: unknown");
    expect(() => textsOf("{{> unknown}}")).toThrow("unknown fragment: unknown");
  });

  test("閉じていない条件は例外にする", () => {
    expect(() => textsOf("{{#big}}\nx\n")).toThrow("unsupported markdown");
  });
});

describe("md の対応しない書き方", () => {
  test.each([
    ["強調", "**太字**"],
    ["コード", "`code`"],
    ["リンク", "[a](b)"],
    ["表", "| a | b |"],
    ["引用", "> 引用"],
    ["区切り線", "---"],
    ["大見出し", "# 見出し"],
    ["3 段目の見出し", "### 見出し"],
    ["HTML", "<b>a</b>"],
  ])("%s は、黙って崩さず例外にする", (_, line) => {
    expect(() => blocksOfMarkdown(`${line}\n`, NO_SLOTS)).toThrow("unsupported markdown");
  });
});
