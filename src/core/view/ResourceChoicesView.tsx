import type { ViewNode } from "@any-bingo/contract/view.ts";
import { useId, type ReactNode } from "react";

import { useRevealOnChange } from "#/core/effects/useRevealOnChange.ts";
import { Button } from "#/core/ui/Button.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { useIconResources, useIntentSink } from "#/core/view/context.ts";
import { ResourceImage } from "#/core/view/ResourceImage.tsx";

import styles from "#/core/view/ResourceChoicesView.module.css";

type Node = Extract<ViewNode<unknown>, { kind: "resource-choices" }>;

type Props = { node: Node };

const ANCHOR_NAME = "--resource-choices-trigger";

const ChoiceButtons = ({ node, onChosen }: Props & { onChosen?: (element: Element) => void }) => {
  const send = useIntentSink();
  const resources = useIconResources();
  const revealSelected = useRevealOnChange(node.selected);
  return (
    <div className={styles.items} data-presentation={node.presentation}>
      {node.items.map((index) => {
        const label = resources[index]?.label ?? resources[index]?.id ?? node.label;
        return (
          <Button
            key={index}
            ref={index === node.selected ? revealSelected : undefined}
            variant="quiet"
            pressed={index === node.selected}
            aria-label={label}
            title={label}
            className={styles.item}
            onClick={(e) => {
              send(node.intent, { kind: "number", value: index });
              onChosen?.(e.currentTarget);
            }}
          >
            <ResourceImage resource={index} />
          </Button>
        );
      })}
    </div>
  );
};

export const ResourceChoicesView = ({ node }: Props): ReactNode => {
  const popoverId = useId();
  if (node.presentation === "inline") return <ChoiceButtons node={node} />;
  return (
    <div className={styles.popoverGroup}>
      <Tooltip label={node.label}>
        <Button
          variant="quiet"
          aria-label={node.label}
          popoverTarget={popoverId}
          className={styles.trigger}
          style={{ anchorName: ANCHOR_NAME }}
        >
          <ResourceImage resource={node.selected} ring={node.ring} />
        </Button>
      </Tooltip>
      <div id={popoverId} popover="auto" className={styles.popover}>
        <ChoiceButtons
          node={node}
          onChosen={(element) => element.closest<HTMLElement>("[popover]")?.hidePopover()}
        />
      </div>
    </div>
  );
};
