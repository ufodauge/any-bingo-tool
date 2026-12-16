import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { Hotkey, ViewNode } from "@any-bingo/contract/view.ts";

import type { EngineScope } from "#/scope.ts";
import { guideViews, type ViewNodes } from "#/views.ts";

type ButtonNode = Extract<ViewNode<unknown>, { kind: "button" }>;

export type HotkeyTarget = { readonly pluginId: PluginId; readonly intent: unknown };

export const shownButtonsOf = (nodes: ViewNodes): readonly ButtonNode[] =>
  nodes.flatMap((node): readonly ButtonNode[] => {
    switch (node.kind) {
      case "button":
        return [node];
      case "group":
        return shownButtonsOf(node.children);
      case "sides":
        return shownButtonsOf([node.top, node.right, node.bottom, node.left]);
      case "steps":
        return shownButtonsOf(node.steps[node.current]?.actions ?? []);
      default:
        return [];
    }
  });

export const hotkeyTargetOf = (scope: EngineScope, hotkey: Hotkey): HotkeyTarget | undefined => {
  for (const { pluginId, value } of guideViews(scope)) {
    const button = shownButtonsOf(value).find(
      (node) => node.hotkey === hotkey && node.disabled !== true,
    );
    if (button !== undefined) return { pluginId, intent: button.intent };
  }
  return undefined;
};
