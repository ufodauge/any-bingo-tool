import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { Disclosure } from "#/core/ui/Disclosure.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { ViewNodeList } from "#/core/view/ViewNodeView.tsx";

type Props = { node: Extract<ViewNode<unknown>, { kind: "disclosure" }> };

export const DisclosureView = ({ node }: Props): ReactNode => (
  <Disclosure Icon={iconOf(node.icon)} label={node.label}>
    <ViewNodeList nodes={node.children} />
  </Disclosure>
);
