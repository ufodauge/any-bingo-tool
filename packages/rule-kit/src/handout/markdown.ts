import type { DocBlock } from "@any-bingo/contract/doc.ts";

export type HandoutSlots<
  Value extends string = never,
  Flag extends string = never,
  Fragment extends string = never,
> = {
  readonly values: Readonly<Record<Value, string | number>>;
  readonly flags: Readonly<Record<Flag, boolean>>;
  readonly fragments: Readonly<Record<Fragment, readonly DocBlock[]>>;
};

export const markdownUsingAllSlots = ({
  values,
  flags,
  fragments,
}: HandoutSlots<string, string, string>): string =>
  [
    ...Object.keys(values).map((name) => `{{${name}}}\n`),
    ...Object.keys(flags).map(
      (name) => `{{#${name}}}\nA\n{{/${name}}}\n{{^${name}}}\nB\n{{/${name}}}\n`,
    ),
    ...Object.keys(fragments).map((name) => `{{> ${name}}}\n`),
  ].join("\n");

export const NO_SLOTS: HandoutSlots = { values: {}, flags: {}, fragments: {} };

/**
 * @example "a\n{{#x}}\nb\n{{/x}}\n" // match: "{{#x}}\n" and "{{/x}}\n"
 * @example "  {{^strict}}  \n" // match: whole line
 * @example "text {{#x}}\n" // no match
 */
const STANDALONE_SECTION_TAG = /^[ \t]*(\{\{[#^/]\w+\}\})[ \t]*\n/gm;

/**
 * @example "{{#bigTiles}}- a\n{{/bigTiles}}" // match: whole text
 * @example "{{^strict}}ひと{{/strict}}" // match: whole text
 * @example "{{#a}}x{{/b}}" // no match
 */
const SECTION = /\{\{([#^])(\w+)\}\}([\s\S]*?)\{\{\/\2\}\}/g;

/**
 * @example "今は {{size}} × {{size}}" // matches: "{{size}}" twice
 * @example "{{winScore}} 点" // match: "{{winScore}}"
 * @example "{{> teamColors}}" // no match
 */
const VALUE = /\{\{(\w+)\}\}/g;

/**
 * @example "{{> teamColors}}" // match: name "teamColors"
 * @example "{{> flow}}" // match: name "flow"
 * @example "text {{> flow}}" // no match
 */
const FRAGMENT_LINE = /^\{\{> (\w+)\}\}$/;

/**
 * @example "## 目的" // match: text "目的"
 * @example "##   準備" // match: text "準備"
 * @example "### 準備" // no match
 */
const HEADING_LINE = /^## +(\S.*)$/;

/**
 * @example "- 盤面は 2 枚" // match: text "盤面は 2 枚"
 * @example "-  a" // match: text "a"
 * @example "-a" // no match
 */
const BULLET_LINE = /^- +(\S.*)$/;

/**
 * @example "1. 選ぶ" // match: text "選ぶ"
 * @example "12. 置く" // match: text "置く"
 * @example "1.置く" // no match
 */
const NUMBERED_LINE = /^\d+\. +(\S.*)$/;

/**
 * @example "  続き" // match: text "続き"
 * @example "\t続き" // match: text "続き"
 * @example "続き" // no match
 */
const INDENTED_LINE = /^[ \t]+(\S.*)$/;

/**
 * @example "**強調**" // match: "*"
 * @example "[a](b)" // match: "]("
 * @example "> 引用" // match: "> "
 */
const UNSUPPORTED_SYNTAX = /[*`]|\]\(|^(?:>|\||\+|#|---)|<\/?[a-z]/i;

type Pending =
  | { readonly kind: "paragraph"; readonly lines: string[] }
  | { readonly kind: "list"; readonly ordered: boolean; readonly items: string[] };

const lookup = <Value>(
  table: Readonly<Record<string, Value>>,
  name: string,
  what: string,
): Value => {
  if (!Object.hasOwn(table, name)) throw new Error(`unknown ${what}: ${name}`);
  return table[name]!;
};

const expandSections = (text: string, flags: Readonly<Record<string, boolean>>): string =>
  text.replace(SECTION, (_, mark: string, name: string, body: string) =>
    lookup(flags, name, "flag") === (mark === "#") ? expandSections(body, flags) : "",
  );

const expandValues = (text: string, values: Readonly<Record<string, string | number>>): string =>
  text.replace(VALUE, (_, name: string) => String(lookup(values, name, "value")));

const blockOfPending = (pending: Pending): DocBlock =>
  pending.kind === "paragraph"
    ? { kind: "paragraph", text: pending.lines.join("") }
    : { kind: "list", ordered: pending.ordered, items: pending.items.map((text) => ({ text })) };

/**
 * @example blocksOfMarkdown("## 目的\n\n勝つ。\n", NO_SLOTS) // => [{ kind: "heading", level: 2, text: "目的" }, { kind: "paragraph", text: "勝つ。" }]
 * @example blocksOfMarkdown("- a\n- b\n", NO_SLOTS) // => [{ kind: "list", ordered: false, items: [{ text: "a" }, { text: "b" }] }]
 * @example blocksOfMarkdown("盤面は {{size}}\n", { ...NO_SLOTS, values: { size: 5 } }) // => [{ kind: "paragraph", text: "盤面は 5" }]
 */
export const blocksOfMarkdown = (
  markdown: string,
  slots: HandoutSlots<string, string, string>,
): DocBlock[] => {
  const blocks: DocBlock[] = [];
  let pending: Pending | undefined;
  const flush = () => {
    if (pending) blocks.push(blockOfPending(pending));
    pending = undefined;
  };
  const addItem = (ordered: boolean, text: string) => {
    if (pending?.kind === "list" && pending.ordered === ordered) pending.items.push(text);
    else {
      flush();
      pending = { kind: "list", ordered, items: [text] };
    }
  };

  const expanded = expandValues(
    expandSections(
      markdown.replaceAll("\r\n", "\n").replace(STANDALONE_SECTION_TAG, "$1"),
      slots.flags,
    ),
    slots.values,
  );

  for (const line of expanded.split("\n").map((text) => text.trimEnd())) {
    const fragment = FRAGMENT_LINE.exec(line)?.[1];
    const heading = HEADING_LINE.exec(line)?.[1];
    const bullet = BULLET_LINE.exec(line)?.[1];
    const numbered = NUMBERED_LINE.exec(line)?.[1];
    const indented = INDENTED_LINE.exec(line)?.[1];
    if (line === "") flush();
    else if (fragment !== undefined) {
      flush();
      blocks.push(...lookup(slots.fragments, fragment, "fragment"));
    } else if (line.includes("{{")) {
      throw new Error(`unsupported markdown: ${line}`);
    } else if (heading !== undefined) {
      flush();
      blocks.push({ kind: "heading", level: 2, text: heading });
    } else if (UNSUPPORTED_SYNTAX.test(line.trim())) {
      throw new Error(`unsupported markdown: ${line}`);
    } else if (bullet !== undefined) addItem(false, bullet);
    else if (numbered !== undefined) addItem(true, numbered);
    else if (indented !== undefined && pending?.kind === "list") {
      pending.items[pending.items.length - 1] += indented;
    } else if (pending?.kind === "paragraph") pending.lines.push(line.trim());
    else {
      flush();
      pending = { kind: "paragraph", lines: [line.trim()] };
    }
  }
  flush();
  return blocks;
};
