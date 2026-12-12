import { defineRule } from "vite-plus/lint/plugins";

import type { AnyNode } from "#lint/ast.ts";

/**
 * @example "top-1"
 * @example "inset-x-0"
 * @example "start-0"
 */
const OFFSET_UTILITY = /^(?:top|right|bottom|left|inset|inset-x|inset-y|start|end)-/;

/**
 * @example "-top-1"
 * @example "-inset-x-2"
 * @example "-translate-y-1"
 */
const NEGATIVE_PREFIX = /^-/;

/**
 * @example " "
 * @example "\t"
 * @example "\n  "
 */
const WHITESPACE_RUN = /\s+/;

const POSITIONING_VALUES = new Set(["absolute", "fixed"]);
const STICKY = "sticky";
const POPOVER_ATTRIBUTE = "popover";

const STYLE_OFFSET_KEYS = new Set([
  "top",
  "right",
  "bottom",
  "left",
  "inset",
  "insetBlock",
  "insetInline",
  "insetBlockStart",
  "insetBlockEnd",
  "insetInlineStart",
  "insetInlineEnd",
]);

/**
 * @example baseUtility("hover:-top-1") // => "top-1"
 * @example baseUtility("md:absolute") // => "absolute"
 * @example baseUtility("inset-x-0") // => "inset-x-0"
 */
const baseUtility = (token: string): string =>
  token.slice(token.lastIndexOf(":") + 1).replace(NEGATIVE_PREFIX, "");

const stringsIn = (node: AnyNode | null | undefined): string[] => {
  if (!node) return [];
  if (node.type === "Literal") return typeof node.value === "string" ? [node.value] : [];
  if (node.type === "TemplateLiteral") {
    const quasis = node.quasis as Array<{ value: { cooked?: string | null; raw: string } }>;
    const expressions = node.expressions as AnyNode[];
    return [...quasis.map((q) => q.value.cooked ?? q.value.raw), ...expressions.flatMap(stringsIn)];
  }
  return Object.entries(node).flatMap(([key, child]) => {
    if (key === "parent") return [];
    if (Array.isArray(child)) return child.flatMap((c) => stringsIn(c as AnyNode));
    if (child && typeof child === "object" && "type" in child) {
      return (child as AnyNode).type === "Identifier" ? [] : stringsIn(child as AnyNode);
    }
    return [];
  });
};

const tokensIn = (node: AnyNode | null | undefined): string[] =>
  stringsIn(node).flatMap((text) => text.split(WHITESPACE_RUN).filter((token) => token !== ""));

const propertyKey = (property: AnyNode): string | undefined => {
  const key = property.key as (AnyNode & { name?: string; value?: unknown }) | undefined;
  if (property.type !== "Property" || !key) return undefined;
  if (key.type === "Identifier" && !property.computed) return key.name;
  return typeof key.value === "string" ? key.value : undefined;
};

const isPositioningLiteral = (value: AnyNode | undefined): boolean =>
  value?.type === "Literal" && POSITIONING_VALUES.has(value.value as string);

const hasAttribute = (opening: AnyNode, name: string): boolean =>
  (opening.attributes as AnyNode[]).some(
    (attr) => attr.type === "JSXAttribute" && (attr.name as { name?: string }).name === name,
  );

const forbiddenClassNameTokens = (tokens: readonly string[], isPopover: boolean): string[] => {
  const isSticky = tokens.some((token) => baseUtility(token) === STICKY);
  return tokens.filter((token) => {
    const utility = baseUtility(token);
    const positioning = POSITIONING_VALUES.has(utility) && !isPopover;
    const offset = OFFSET_UTILITY.test(utility) && !isSticky;
    return positioning || offset;
  });
};

const forbiddenStyleProperties = (
  properties: readonly AnyNode[],
  isPopover: boolean,
): AnyNode[] => {
  const isSticky = properties.some(
    (property) =>
      propertyKey(property) === "position" && (property.value as AnyNode).value === STICKY,
  );
  return properties.filter((property) => {
    const key = propertyKey(property);
    if (key === undefined) return false;
    const offset = STYLE_OFFSET_KEYS.has(key) && !isSticky;
    const positioning =
      key === "position" && isPositioningLiteral(property.value as AnyNode) && !isPopover;
    return offset || positioning;
  });
};

export const noOffsetPositioning = defineRule({
  meta: {
    messages: {
      className:
        "`{{token}}` での位置指定は禁止。grid / flex / place-self で配置し、ずらしは translate、popover は anchor positioning を使う。",
      style:
        "style の `{{key}}` での位置指定は禁止。grid / flex / place-self で配置し、ずらしは translate、popover は anchor positioning を使う。",
    },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        const attr = node as unknown as AnyNode & {
          name: { name?: string };
          value?: AnyNode & { expression?: AnyNode };
        };
        const opening = (node as unknown as { parent: AnyNode }).parent;
        const isPopover = hasAttribute(opening, POPOVER_ATTRIBUTE);
        if (attr.name.name === "className") {
          for (const token of forbiddenClassNameTokens(tokensIn(attr.value), isPopover)) {
            context.report({ node: attr as never, messageId: "className", data: { token } });
          }
        }
        if (attr.name.name === "style" && attr.value?.expression?.type === "ObjectExpression") {
          const properties = attr.value.expression.properties as AnyNode[];
          for (const property of forbiddenStyleProperties(properties, isPopover)) {
            context.report({
              node: property as never,
              messageId: "style",
              data: { key: propertyKey(property) },
            });
          }
        }
      },
    };
  },
});
