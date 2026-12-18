import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { isFixable, type Requirement } from "@any-bingo/engine/requirements.ts";
import type { ReactNode, Ref } from "react";

import { Button } from "#/core/ui/Button.tsx";
import { Dialog } from "#/core/ui/Dialog.tsx";
import { Icon } from "#/core/ui/Icon.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { conditionStepOf } from "#/features/settings/requirementLabels.ts";
import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/PluginPlanDialog.module.css";

export type PluginPlan =
  | {
      readonly kind: "enable";
      readonly plugin: AnyPluginDefinition;
      readonly requirement: Requirement;
      readonly isChosen: boolean;
    }
  | {
      readonly kind: "disable";
      readonly plugin: AnyPluginDefinition;
      readonly dependents: readonly AnyPluginDefinition[];
    };

type Props = {
  dialogRef: Ref<HTMLDialogElement>;
  plan: PluginPlan | undefined;
  onConfirm: (plan: PluginPlan) => void;
  onDeselect: (plugin: AnyPluginDefinition) => void;
};

const messagesOf = (plugin: AnyPluginDefinition) =>
  plugin.slot === "rule" ? settingsMessages.requirements.rule : settingsMessages.requirements;

const PluginList = ({ plugins }: { plugins: readonly AnyPluginDefinition[] }): ReactNode => (
  <ul className={styles.list}>
    {plugins.map(({ id, icon, label }) => (
      <li key={id} className={styles.item}>
        <Icon Icon={iconOf(icon)} />
        {label}
      </li>
    ))}
  </ul>
);

const TextList = ({ items }: { items: readonly string[] }): ReactNode => (
  <ul className={styles.list}>
    {items.map((item) => (
      <li key={item} className={styles.item}>
        {item}
      </li>
    ))}
  </ul>
);

const Section = ({ title, children }: { title: string; children: ReactNode }): ReactNode => (
  <section className={styles.section}>
    <h3 className={styles.heading}>{title}</h3>
    {children}
  </section>
);

const EnableBody = ({
  plugin,
  requirement,
}: {
  plugin: AnyPluginDefinition;
  requirement: Requirement;
}): ReactNode => (
  <>
    <Section title={messagesOf(plugin).enableTitle}>
      <PluginList plugins={[plugin, ...requirement.plugins]} />
    </Section>
    {requirement.fixes.length > 0 && (
      <Section title={settingsMessages.requirements.settingsTitle}>
        <TextList items={requirement.fixes.map(({ condition }) => conditionStepOf(condition))} />
      </Section>
    )}
    {requirement.disables.length > 0 && (
      <Section title={settingsMessages.requirements.disableTitle}>
        <PluginList plugins={requirement.disables} />
      </Section>
    )}
    {!isFixable(requirement) && (
      <Section title={settingsMessages.requirements.missingTitle}>
        <TextList items={[ruleMessages.missingProvider]} />
      </Section>
    )}
  </>
);

export const PluginPlanDialog = ({ dialogRef, plan, onConfirm, onDeselect }: Props): ReactNode => (
  <Dialog dialogRef={dialogRef}>
    {plan?.kind === "enable" && <EnableBody plugin={plan.plugin} requirement={plan.requirement} />}
    {plan?.kind === "disable" && (
      <Section title={settingsMessages.requirements.disableTitle}>
        <PluginList plugins={plan.dependents} />
      </Section>
    )}
    <div className={styles.actions}>
      <form method="dialog">
        <Button type="submit" variant="quiet">
          {settingsMessages.requirements.cancel}
        </Button>
      </form>
      {plan?.kind === "enable" && plan.isChosen && (
        <form method="dialog">
          <Button type="submit" variant="quiet" onClick={() => onDeselect(plan.plugin)}>
            {messagesOf(plan.plugin).deselect}
          </Button>
        </form>
      )}
      {plan !== undefined && (
        <form method="dialog">
          <Button
            type="submit"
            variant="default"
            disabled={plan.kind === "enable" && !isFixable(plan.requirement)}
            onClick={() => onConfirm(plan)}
          >
            {plan.kind === "enable"
              ? messagesOf(plan.plugin).enableAll
              : settingsMessages.requirements.disableAll}
          </Button>
        </form>
      )}
    </div>
  </Dialog>
);
