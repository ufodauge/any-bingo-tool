import type { FlowStep, StepQuota, ViewNode } from "@any-bingo/contract/view.ts";
import type { CSSProperties, ReactNode } from "react";

import { Icon } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { cssColorOf } from "#/core/view/color.ts";
import { iconOf } from "#/core/view/icons.ts";
import { ViewNodeList } from "#/core/view/ViewNodeView.tsx";

import styles from "#/core/view/StepsView.module.css";

type StepsNode = Extract<ViewNode<unknown>, { kind: "steps" }>;

type StepState = "done" | "current" | "upcoming";

const stateOf = (index: number, current: number): StepState => {
  if (index === current) return "current";
  return index < current ? "done" : "upcoming";
};

const tintStyleOf = (variable: string, tint: StepQuota["tint"]): CSSProperties =>
  ({ [variable]: tint === undefined ? undefined : cssColorOf(tint) }) as CSSProperties;

const Quota = ({ quota }: { quota: StepQuota }): ReactNode => (
  <span className={styles.quota} style={tintStyleOf("--quota-tint", quota.tint)}>
    {Array.from({ length: quota.total }, (_, i) => (
      <span key={i} className={styles.pip} data-spent={i >= quota.left ? "" : undefined} />
    ))}
  </span>
);

type StepProps = { step: FlowStep<unknown>; state: StepState };

const Step = ({ step, state }: StepProps): ReactNode => (
  <li
    className={styles.step}
    data-state={state}
    aria-current={state === "current" ? "step" : undefined}
    style={tintStyleOf("--step-tint", step.tint)}
  >
    <Tooltip label={step.label}>
      <span className={styles.mark} role="img" aria-label={step.label}>
        <Icon Icon={iconOf(step.icon)} />
      </span>
    </Tooltip>
    {step.quotas.map((quota, i) => (
      <Quota key={i} quota={quota} />
    ))}
    {state === "current" && step.actions.length > 0 && (
      <span className={styles.actions}>
        <ViewNodeList nodes={step.actions} />
      </span>
    )}
  </li>
);

type Props = { node: StepsNode };

export const StepsView = ({ node }: Props): ReactNode => (
  <ol className={styles.steps} aria-label={node.label}>
    {node.steps.map((step, i) => (
      <Step key={i} step={step} state={stateOf(i, node.current)} />
    ))}
  </ol>
);
