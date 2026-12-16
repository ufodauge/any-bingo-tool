import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { ResourceImage } from "#/core/view/ResourceImage.tsx";

type Props = { node: Extract<ViewNode<unknown>, { kind: "resource-image" }> };

export const ResourceImageView = ({ node }: Props): ReactNode => (
  <ResourceImage resource={node.resource} ring={node.ring} />
);
