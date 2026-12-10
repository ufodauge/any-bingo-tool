import { Replace } from "lucide-react";

import { definePlugin } from "../../core/plugin/definePlugin";
import { decorateReplaceContent } from "./decorate";
import { replaceContentDef } from "./def";
import { ReplaceContentMenuSection } from "./ReplaceContentMenuSection";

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
