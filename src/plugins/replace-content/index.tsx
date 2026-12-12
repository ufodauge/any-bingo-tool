import { Replace } from "lucide-react";

import { definePlugin } from "#/core/plugin/definePlugin.ts";
import { decorateReplaceContent } from "#/plugins/replace-content/decorate.ts";
import { replaceContentDef } from "#/plugins/replace-content/def.ts";
import { ReplaceContentMenuSection } from "#/plugins/replace-content/ReplaceContentMenuSection.tsx";

const BEFORE_CONCEAL_DECORATED = 5;

export const replaceContentPlugin = definePlugin({
  ...replaceContentDef,
  Icon: Replace,
  decorateTile: decorateReplaceContent,
  decorateOrder: BEFORE_CONCEAL_DECORATED,
  CellMenuSection: (props) => (
    <ReplaceContentMenuSection plugin={replaceContentPlugin} {...props} />
  ),
});
