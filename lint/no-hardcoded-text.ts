import { defineRule } from "vite-plus/lint/plugins";

import type { AnyNode } from "#lint/ast.ts";

/**
 * @example "設定"
 * @example "Save"
 * @example "x 3"
 */
const HAS_LETTER = /\p{L}/u;

/**
 * @example "設定"
 * @example "ひらがな"
 * @example "カタカナ"
 */
const HAS_JAPANESE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

const SCREEN_ATTRIBUTES = new Set([
  "aria-label",
  "aria-description",
  "aria-placeholder",
  "aria-roledescription",
  "aria-valuetext",
  "label",
  "legend",
  "title",
  "placeholder",
  "alt",
]);

const SCREEN_PROPERTIES = new Set([
  "label",
  "legend",
  "title",
  "placeholder",
  "description",
  "alt",
  "ariaLabel",
]);

const textsOf = (node: AnyNode | null | undefined): Array<{ node: AnyNode; text: string }> => {
  if (!node) return [];
  switch (node.type) {
    case "Literal":
      return typeof node.value === "string" ? [{ node, text: node.value }] : [];
    case "TemplateLiteral": {
      const quasis = node.quasis as Array<{ value: { cooked?: string | null; raw: string } }>;
      return [{ node, text: quasis.map((q) => q.value.cooked ?? q.value.raw).join("") }];
    }
    case "ConditionalExpression":
      return [...textsOf(node.consequent as AnyNode), ...textsOf(node.alternate as AnyNode)];
    case "LogicalExpression":
      return [...textsOf(node.left as AnyNode), ...textsOf(node.right as AnyNode)];
    case "JSXExpressionContainer":
      return textsOf(node.expression as AnyNode);
    default:
      return [];
  }
};

const propertyName = (property: AnyNode): string | undefined => {
  const key = property.key as (AnyNode & { name?: string; value?: unknown }) | undefined;
  if (!key || property.computed) return undefined;
  if (key.type === "Identifier") return key.name;
  return typeof key.value === "string" ? key.value : undefined;
};

const attributeName = (attribute: AnyNode): string | undefined => {
  const name = attribute.name as (AnyNode & { name?: string }) | undefined;
  return name?.type === "JSXIdentifier" ? name.name : undefined;
};

export const noHardcodedText = defineRule({
  meta: {
    messages: {
      jsxText: "画面に出す文字は `#/messages/` から参照する。",
      screenValue: "`{{name}}` の文字は `#/messages/` から参照する。",
      japanese: "日本語の文字列は `#/messages/` に置く。",
    },
    schema: [],
  },
  create(context) {
    const reported = new WeakSet<object>();
    const report = (node: AnyNode, messageId: string, name = "") => {
      if (reported.has(node)) return;
      reported.add(node);
      context.report({ node: node as never, messageId, data: { name } });
    };
    const reportTexts = (value: AnyNode | null | undefined, name: string) => {
      for (const { node, text } of textsOf(value)) {
        if (HAS_LETTER.test(text)) report(node, "screenValue", name);
      }
    };

    return {
      JSXText(node) {
        const { value } = node as unknown as { value: string };
        if (value.trim() !== "") report(node as never, "jsxText");
      },
      JSXAttribute(node) {
        const attribute = node as unknown as AnyNode;
        const name = attributeName(attribute);
        if (name !== undefined && SCREEN_ATTRIBUTES.has(name)) {
          reportTexts(attribute.value as AnyNode | null, name);
        }
      },
      JSXExpressionContainer(node) {
        const container = node as unknown as AnyNode;
        const parentType = container.parent?.type;
        if (parentType === "JSXElement" || parentType === "JSXFragment") {
          for (const { node: text, text: value } of textsOf(container)) {
            if (HAS_LETTER.test(value)) report(text, "jsxText");
          }
        }
      },
      Property(node) {
        const property = node as unknown as AnyNode;
        const name = propertyName(property);
        if (name !== undefined && SCREEN_PROPERTIES.has(name)) {
          reportTexts(property.value as AnyNode, name);
        }
      },
      Literal(node) {
        const { value } = node as unknown as { value: unknown };
        if (typeof value === "string" && HAS_JAPANESE.test(value))
          report(node as never, "japanese");
      },
      TemplateLiteral(node) {
        for (const { node: text, text: value } of textsOf(node as never)) {
          if (HAS_JAPANESE.test(value)) report(text, "japanese");
        }
      },
    };
  },
});
